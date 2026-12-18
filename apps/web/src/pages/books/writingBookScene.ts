import * as THREE from 'three';

import { resolvedCover, type BookProject } from './bookModel';
import {
  WRITING_PAGE_HEIGHT,
  WRITING_PAGE_WIDTH,
  mirrorPageCanvas,
  renderWritingBookPage,
  type WritingPageCanvasInput,
  type WritingPageKind,
} from './writingBookCanvas';

const PAGE_WIDTH = 3.12;
const PAGE_HEIGHT = PAGE_WIDTH * (WRITING_PAGE_HEIGHT / WRITING_PAGE_WIDTH);
const PAGE_GAP = 0.038;
const PAGE_Z = 0.018;
const CAMERA_FOV = 30;
const TURN_DURATION = 780;
const MIN_ZOOM = 1;
const MAX_ZOOM = 3.2;
const BOOK_LAYER = 0;
const TURN_LEAF_LAYER = 1;

export type BookTurnDirection = 'next' | 'prev';

export interface BookScenePage {
  kind: WritingPageKind;
  text: string;
  pageNo: number;
  totalPages: number;
}

export interface BookTurnOptions {
  direction: BookTurnDirection;
  targetLeft: BookScenePage;
  target: BookScenePage;
  onComplete: () => void;
}

export interface WritingBookSceneOptions {
  onOverlayTransform?: (transforms: {
    left: string | null;
    right: string | null;
  }) => void;
  onZoomChange?: (zoom: number) => void;
  onCompactChange?: (compact: boolean) => void;
}

interface TextureWithCanvas {
  texture: THREE.CanvasTexture;
  canvas: HTMLCanvasElement;
}

function createShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createRadialGradient(512, 384, 40, 512, 384, 500);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0.46)');
    gradient.addColorStop(0.4, 'rgba(0, 0, 0, 0.22)');
    gradient.addColorStop(0.72, 'rgba(0, 0, 0, 0.07)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createPageEdgeTexture(accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#efe6d2';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let y = 1; y < canvas.height; y += 2) {
      ctx.fillStyle = y % 4 === 1 ? 'rgba(122, 101, 70, 0.2)' : 'rgba(255, 255, 255, 0.4)';
      ctx.fillRect(0, y, canvas.width, 0.7);
    }
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.2;
    ctx.fillRect(0, 0, 2, canvas.height);
    ctx.fillRect(canvas.width - 2, 0, 2, canvas.height);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 2);
  return texture;
}

function createTurnShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const gradient = ctx.createLinearGradient(0, 0, canvas.width, 0);
    gradient.addColorStop(0, 'rgba(18, 12, 6, 0)');
    gradient.addColorStop(0.42, 'rgba(18, 12, 6, 0.04)');
    gradient.addColorStop(0.76, 'rgba(18, 12, 6, 0.2)');
    gradient.addColorStop(1, 'rgba(18, 12, 6, 0.46)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function easeInOutSine(value: number): number {
  return -(Math.cos(Math.PI * value) - 1) / 2;
}

/**
 * Homography from an element rectangle to four projected page corners.
 * CSS's matrix3d is column-major, which makes the mapping pleasantly direct.
 */
function pageQuadTransform(
  width: number,
  height: number,
  points: Array<{ x: number; y: number }>,
): string | null {
  if (points.length !== 4) return null;
  if (points.some((point) => !Number.isFinite(point.x) || !Number.isFinite(point.y))) {
    return null;
  }
  const [p0, p1, p2, p3] = points;
  const dx1 = p1.x - p2.x;
  const dx2 = p3.x - p2.x;
  const dx3 = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y;
  const dy2 = p3.y - p2.y;
  const dy3 = p0.y - p1.y + p2.y - p3.y;

  let a: number;
  let b: number;
  let c: number;
  let d: number;
  let e: number;
  let f: number;
  let g = 0;
  let h = 0;

  if (Math.abs(dx3) < 1e-9 && Math.abs(dy3) < 1e-9) {
    a = p1.x - p0.x;
    b = p2.x - p1.x;
    c = p0.x;
    d = p1.y - p0.y;
    e = p2.y - p1.y;
    f = p0.y;
  } else {
    const denominator = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(denominator) < 1e-9) return null;
    g = (dx3 * dy2 - dx2 * dy3) / denominator;
    h = (dx1 * dy3 - dx3 * dy1) / denominator;
    a = p1.x - p0.x + g * p1.x;
    b = p3.x - p0.x + h * p3.x;
    c = p0.x;
    d = p1.y - p0.y + g * p1.y;
    e = p3.y - p0.y + h * p3.y;
    f = p0.y;
  }

  return `matrix3d(${[
    a / width,
    d / width,
    0,
    g / width,
    b / height,
    e / height,
    0,
    h / height,
    0,
    0,
    1,
    0,
    c,
    f,
    0,
    1,
  ].join(',')})`;
}

export class WritingBookScene {
  private readonly container: HTMLElement;
  private readonly eventRoot: HTMLElement;
  private readonly options: WritingBookSceneOptions;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly turnRenderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 100);
  private readonly bookGroup = new THREE.Group();
  private readonly leftPage: THREE.Mesh<
    THREE.PlaneGeometry,
    THREE.MeshBasicMaterial
  >;
  private readonly rightPage: THREE.Mesh<
    THREE.PlaneGeometry,
    THREE.MeshBasicMaterial
  >;
  private readonly coverMaterial: THREE.MeshStandardMaterial;
  private readonly coverEdgeMaterial: THREE.LineBasicMaterial;
  private readonly pageEdgeTextures: THREE.Texture[] = [];
  private readonly shadowTexture: THREE.CanvasTexture;
  private readonly resizeObserver: ResizeObserver;
  private readonly maxAnisotropy: number;

  private project: BookProject | null = null;
  private familyName = '';
  private surname = '';
  private sectionTitle = '';
  private designKey = '';
  private pages: string[] = [''];
  private pageIndex = 0;
  private leftKey = '';
  private rightKey = '';
  private leftTexture: THREE.CanvasTexture | null = null;
  private rightTexture: THREE.CanvasTexture | null = null;
  private disposed = false;
  private turning = false;

  private cameraDistance = 10;
  private compactView = false;
  private compactSide: 'left' | 'right' = 'right';
  private zoom = 1;
  private panX = 0;
  private panY = 0;
  private panMode = false;
  private panning = false;
  private panPointerId: number | null = null;
  private panLastX = 0;
  private panLastY = 0;
  private readonly handleWheel = (event: WheelEvent) => this.onWheel(event);
  private readonly handlePointerDown = (event: PointerEvent) => this.onPanStart(event);
  private readonly handlePointerMove = (event: PointerEvent) => this.onPanMove(event);
  private readonly handlePointerEnd = (event: PointerEvent) => this.onPanEnd(event);

  private leafPivot: THREE.Group | null = null;
  private leafMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial[]> | null = null;
  private leafShadow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null;
  private leafBasePositions: Float32Array | null = null;
  private leafBackTexture: THREE.CanvasTexture | null = null;
  private leafFrontTexture: THREE.CanvasTexture | null = null;
  private leafTurnStart = 0;
  private leafComplete: (() => void) | null = null;
  private leafSwapDone = false;
  private leafAnimationFrame = 0;
  private turnDuration = TURN_DURATION;

  constructor(container: HTMLElement, options: WritingBookSceneOptions = {}) {
    this.container = container;
    // The editable sheet is a sibling of the WebGL layer; bind interaction to
    // the stage so wheel/pointer events from the sheet reach the camera too.
    this.eventRoot = container.parentElement ?? container;
    this.options = options;
    this.renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'default',
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.domElement.className = 'book3d-canvas';
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    container.appendChild(this.renderer.domElement);
    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    // The turning leaf must draw above the two editable DOM sheets, otherwise
    // the current page would vanish as soon as the sheets are hidden. A second
    // transparent canvas renders only the leaf; the main canvas keeps the
    // static book pages underneath the DOM.
    this.turnRenderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'default',
    });
    this.turnRenderer.setClearColor(0x000000, 0);
    this.turnRenderer.outputColorSpace = THREE.SRGBColorSpace;
    this.turnRenderer.domElement.className = 'book3d-turn-canvas';
    this.turnRenderer.domElement.setAttribute('aria-hidden', 'true');
    this.eventRoot.appendChild(this.turnRenderer.domElement);

    const cover = resolvedCover(
      // Use the neutral first cover until setContent is called. This avoids a
      // flash of an unstyled book while React finishes its first effect.
      {
        coverId: 'ivory',
        design: { coverPalette: {} },
      } as BookProject,
    );
    this.coverMaterial = new THREE.MeshStandardMaterial({
      color: cover.backgroundDark,
      roughness: 0.72,
      metalness: 0.04,
    });

    // Keep writing close to a flat spread. The old 8.6-degree tilt looked
    // dramatic but made small vertical Chinese text harder to read and edit.
    this.bookGroup.rotation.x = -0.055;
    this.bookGroup.rotation.y = 0;
    this.scene.add(this.bookGroup);

    const caseGeometry = new THREE.BoxGeometry(
      PAGE_WIDTH * 2 + PAGE_GAP + 0.32,
      PAGE_HEIGHT + 0.3,
      0.13,
    );
    const coverMesh = new THREE.Mesh(caseGeometry, this.coverMaterial);
    coverMesh.position.z = -0.28;
    this.bookGroup.add(coverMesh);
    const coverEdgeGeometry = new THREE.EdgesGeometry(caseGeometry);
    this.coverEdgeMaterial = new THREE.LineBasicMaterial({
      color: cover.accent,
      transparent: true,
      opacity: 0.42,
    });
    const coverEdge = new THREE.LineSegments(
      coverEdgeGeometry,
      this.coverEdgeMaterial,
    );
    coverEdge.position.copy(coverMesh.position);
    this.bookGroup.add(coverEdge);

    const stackGeometry = new THREE.BoxGeometry(PAGE_WIDTH, PAGE_HEIGHT, 0.22);
    this.pageEdgeTextures.push(createPageEdgeTexture(cover.accent));
    const edgeTexture = this.pageEdgeTextures[0];
    const stackMaterials = [
      new THREE.MeshBasicMaterial({ map: edgeTexture, toneMapped: false }),
      new THREE.MeshBasicMaterial({ map: edgeTexture, toneMapped: false }),
      new THREE.MeshBasicMaterial({ map: edgeTexture, toneMapped: false }),
      new THREE.MeshBasicMaterial({ map: edgeTexture, toneMapped: false }),
      new THREE.MeshBasicMaterial({ color: '#f1e7d2', toneMapped: false }),
      new THREE.MeshBasicMaterial({ color: '#e2d6be', toneMapped: false }),
    ];
    const leftStack = new THREE.Mesh(stackGeometry, stackMaterials);
    leftStack.position.set(-(PAGE_WIDTH + PAGE_GAP) / 2, 0, -0.12);
    this.bookGroup.add(leftStack);
    const rightStack = new THREE.Mesh(stackGeometry, stackMaterials);
    rightStack.position.set((PAGE_WIDTH + PAGE_GAP) / 2, 0, -0.12);
    this.bookGroup.add(rightStack);

    const leftPageGeometry = new THREE.PlaneGeometry(PAGE_WIDTH, PAGE_HEIGHT, 1, 1);
    this.leftPage = new THREE.Mesh(
      leftPageGeometry,
      new THREE.MeshBasicMaterial({ toneMapped: false }),
    );
    this.leftPage.position.set(-(PAGE_WIDTH + PAGE_GAP) / 2, 0, PAGE_Z);
    this.bookGroup.add(this.leftPage);
    const rightPageGeometry = new THREE.PlaneGeometry(PAGE_WIDTH, PAGE_HEIGHT, 1, 1);
    this.rightPage = new THREE.Mesh(
      rightPageGeometry,
      new THREE.MeshBasicMaterial({ toneMapped: false }),
    );
    this.rightPage.position.set((PAGE_WIDTH + PAGE_GAP) / 2, 0, PAGE_Z);
    this.bookGroup.add(this.rightPage);

    // A narrow center strip under the pages reads as the book's spine.
    const spine = new THREE.Mesh(
      new THREE.BoxGeometry(PAGE_GAP + 0.08, PAGE_HEIGHT - 0.05, 0.2),
      new THREE.MeshStandardMaterial({
        color: cover.backgroundDark,
        roughness: 0.78,
        metalness: 0.02,
      }),
    );
    spine.position.set(0, 0, -0.1);
    this.bookGroup.add(spine);

    const ribbon = new THREE.Mesh(
      new THREE.PlaneGeometry(0.16, 1.08),
      new THREE.MeshBasicMaterial({
        color: cover.accent,
        transparent: true,
        opacity: 0.88,
        toneMapped: false,
      }),
    );
    ribbon.position.set(0.72, -PAGE_HEIGHT / 2 - 0.4, 0.07);
    ribbon.rotation.z = -0.06;
    this.bookGroup.add(ribbon);
    const ribbonTip = new THREE.Mesh(
      new THREE.PlaneGeometry(0.17, 0.18),
      new THREE.MeshBasicMaterial({
        color: '#d7bd8a',
        transparent: true,
        opacity: 0.9,
        toneMapped: false,
      }),
    );
    ribbonTip.position.set(0.74, -PAGE_HEIGHT / 2 - 0.94, 0.075);
    ribbonTip.rotation.z = 0.2;
    this.bookGroup.add(ribbonTip);

    this.shadowTexture = createShadowTexture();
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(8.2, 6.2),
      new THREE.MeshBasicMaterial({
        map: this.shadowTexture,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    shadow.position.set(0.2, -0.32, -0.62);
    this.scene.add(shadow);

    this.scene.add(new THREE.HemisphereLight(0xfff7e6, 0x262923, 1.8));
    const keyLight = new THREE.DirectionalLight(0xfff0cf, 2.4);
    keyLight.position.set(-4.5, 5.5, 6);
    this.scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xc7dfe4, 1.1);
    rimLight.position.set(5, -2, 4);
    this.scene.add(rimLight);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.eventRoot.addEventListener('wheel', this.handleWheel, { passive: false });
    this.eventRoot.addEventListener('pointerdown', this.handlePointerDown);
    this.eventRoot.addEventListener('pointermove', this.handlePointerMove);
    this.eventRoot.addEventListener('pointerup', this.handlePointerEnd);
    this.eventRoot.addEventListener('pointercancel', this.handlePointerEnd);
    this.resize();
  }

  get isTurning(): boolean {
    return this.turning;
  }

  setContent(
    project: BookProject,
    familyName: string,
    surname: string,
    sectionTitle: string,
  ): void {
    const nextDesignKey = JSON.stringify({
      title: project.title,
      subtitle: project.subtitle,
      hallName: project.hallName,
      compiler: project.compiler,
      coverId: project.coverId,
      palette: project.design?.coverPalette,
      layout: project.design?.layout,
      page: project.design?.page,
      direction: project.writingDirection,
      familyName,
      surname,
      sectionTitle,
    });
    if (nextDesignKey === this.designKey) return;

    this.project = project;
    this.familyName = familyName;
    this.surname = surname;
    this.sectionTitle = sectionTitle;
    this.designKey = nextDesignKey;
    const cover = resolvedCover(project);
    const newColor = new THREE.Color(cover.backgroundDark);
    this.coverMaterial.color.copy(newColor);
    this.coverMaterial.needsUpdate = true;
    this.coverEdgeMaterial.color.set(cover.accent);
    this.invalidateSpread();
    if (!this.turning) this.refreshBasePages();
  }

  setPages(pages: string[], pageIndex: number): void {
    this.pages = pages.length ? [...pages] : [''];
    this.pageIndex = Math.max(0, Math.min(pageIndex, this.pages.length - 1));
    if (!this.turning) this.refreshBasePages();
  }

  refresh(): void {
    this.invalidateSpread();
    if (!this.turning) {
      this.refreshBasePages();
      this.render();
      this.updateOverlayTransform();
    }
  }

  private invalidateSpread(): void {
    this.leftKey = '';
    this.rightKey = '';
  }

  private pageSpec(index: number, kind: 'writing' | 'blank' = 'writing'): BookScenePage {
    if (index < 0) {
      return {
        kind: 'guide',
        text: '',
        pageNo: 0,
        totalPages: this.pages.length,
      };
    }
    return {
      kind,
      text: kind === 'writing' ? this.pages[index] ?? '' : '',
      pageNo: index + 1,
      totalPages: this.pages.length,
    };
  }

  private pageInput(
    page: BookScenePage,
    side: 'left' | 'right',
  ): WritingPageCanvasInput {
    return {
      project: this.project as BookProject,
      familyName: this.familyName,
      surname: this.surname,
      sectionTitle: this.sectionTitle,
      body: page.text,
      pageNo: page.pageNo,
      totalPages: page.totalPages,
      side,
      kind: page.kind,
    };
  }

  private createPageTexture(
    page: BookScenePage,
    side: 'left' | 'right',
  ): TextureWithCanvas {
    const canvas = renderWritingBookPage(this.pageInput(page, side));
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = this.maxAnisotropy;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return { texture, canvas };
  }

  private replaceBaseTexture(
    side: 'left' | 'right',
    texture: THREE.CanvasTexture,
  ): void {
    const mesh = side === 'left' ? this.leftPage : this.rightPage;
    const previous = mesh.material.map;
    if (previous === texture) return;
    mesh.material.map = texture;
    mesh.material.needsUpdate = true;
    if (previous && previous !== this.leafBackTexture) previous.dispose();
    if (side === 'left') {
      this.leftTexture = texture;
    } else {
      this.rightTexture = texture;
    }
  }

  private refreshBasePages(): void {
    if (!this.project || this.disposed) return;
    const total = this.pages.length;
    const leftPage: BookScenePage =
      this.pageIndex <= 0 ? this.pageSpec(-1) : this.pageSpec(this.pageIndex - 1);
    // Keep the canonical page under the editable sheet. The sheet is opaque in
    // idle state, so it covers this texture; during a turn the same page can be
    // revealed without a blank flash while React commits the next page.
    const rightPage = this.pageSpec(this.pageIndex);
    const leftKey = `${this.designKey}|${leftPage.kind}|${leftPage.pageNo}|${total}|${leftPage.text}`;
    const rightKey = `${this.designKey}|right|${rightPage.pageNo}|${total}`;
    let changed = false;

    if (leftKey !== this.leftKey) {
      const { texture } = this.createPageTexture(leftPage, 'left');
      this.replaceBaseTexture('left', texture);
      this.leftKey = leftKey;
      changed = true;
    }
    if (rightKey !== this.rightKey) {
      const { texture } = this.createPageTexture(rightPage, 'right');
      this.replaceBaseTexture('right', texture);
      this.rightKey = rightKey;
      changed = true;
    }
    if (!changed) return;
    this.render();
    this.updateOverlayTransform();
  }

  private resize(): void {
    if (this.disposed) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (width < 2 || height < 2) return;

    const aspect = width / height;
    const compact = aspect < 0.92;
    if (compact !== this.compactView) {
      this.compactView = compact;
      this.options.onCompactChange?.(compact);
    }
    // Leave enough room for a sheet to stand up under perspective. This avoids
    // compensating with a scale animation, which reads as the page shrinking.
    const verticalNeed = PAGE_HEIGHT * (compact ? 1.14 : 1.22);
    const horizontalNeed = compact
      ? PAGE_WIDTH * 1.2
      : (PAGE_WIDTH * 2 + PAGE_GAP) * 1.08;
    const tan = Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2));
    this.cameraDistance = Math.max(
      verticalNeed / (2 * tan),
      horizontalNeed / (2 * tan * aspect),
      7.5,
    );

    this.camera.fov = CAMERA_FOV;
    this.camera.aspect = aspect;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.renderer.domElement.style.width = `${width}px`;
    this.renderer.domElement.style.height = `${height}px`;
    this.turnRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.turnRenderer.setSize(width, height, false);
    this.turnRenderer.domElement.style.width = `${width}px`;
    this.turnRenderer.domElement.style.height = `${height}px`;

    this.setCameraTransform();
    this.render();
    this.updateOverlayTransform();
    this.options.onZoomChange?.(this.zoom);
  }

  private baseFocusX(): number {
    if (!this.compactView) return 0;
    const pageCenter = (PAGE_WIDTH + PAGE_GAP) / 2;
    return this.compactSide === 'left' ? -pageCenter : pageCenter;
  }

  private setCameraTransform(): void {
    const focusX = this.baseFocusX() + this.panX;
    const focusY = this.panY;
    this.camera.position.set(focusX, 0.03 + focusY, this.cameraDistance);
    this.camera.lookAt(focusX, focusY, 0);
    this.camera.zoom = this.zoom;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld(true);
    this.bookGroup.updateMatrixWorld(true);
  }

  private clampPan(): void {
    this.panX = THREE.MathUtils.clamp(this.panX, -PAGE_WIDTH * 2.2, PAGE_WIDTH * 2.2);
    this.panY = THREE.MathUtils.clamp(
      this.panY,
      -PAGE_HEIGHT * 1.4,
      PAGE_HEIGHT * 1.4,
    );
  }

  private projectWorldToScreen(world: THREE.Vector3): { x: number; y: number } {
    const viewport = this.container.getBoundingClientRect();
    const ndc = world.clone().project(this.camera);
    return {
      x: viewport.left + (ndc.x * 0.5 + 0.5) * viewport.width,
      y: viewport.top + (-ndc.y * 0.5 + 0.5) * viewport.height,
    };
  }

  private activePageCenterWorld(): THREE.Vector3 {
    return this.rightPage.localToWorld(new THREE.Vector3(0, 0, 0));
  }

  private pagePointAtClient(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.container.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, this.camera);
    const hits = raycaster.intersectObjects([this.rightPage, this.leftPage], false);
    return hits[0]?.point ?? null;
  }

  private worldPerPixelAt(world: THREE.Vector3): number {
    const depth = Math.max(0.2, this.camera.position.z - world.z);
    const visibleHeight =
      (2 * depth * Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2))) / this.zoom;
    return visibleHeight / Math.max(1, this.container.clientHeight);
  }

  private applyView(): void {
    if (this.disposed) return;
    this.setCameraTransform();
    this.render();
    this.updateOverlayTransform();
    this.options.onZoomChange?.(this.zoom);
  }

  private zoomBy(factor: number, anchor?: { x: number; y: number }): void {
    if (this.disposed) return;
    const nextZoom = THREE.MathUtils.clamp(this.zoom * factor, MIN_ZOOM, MAX_ZOOM);
    if (Math.abs(nextZoom - this.zoom) < 0.0005) return;

    const rect = this.container.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    let anchorWorld: THREE.Vector3 | null;
    let targetScreen: { x: number; y: number };
    if (anchor) {
      targetScreen = anchor;
      anchorWorld = this.pagePointAtClient(anchor.x, anchor.y);
    } else {
      targetScreen = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
      anchorWorld = null;
    }
    anchorWorld ??= this.activePageCenterWorld();

    this.zoom = nextZoom;
    if (this.zoom <= MIN_ZOOM + 0.0005) {
      this.panX = 0;
      this.panY = 0;
      this.applyView();
      return;
    }

    this.setCameraTransform();
    // Two correction passes are enough to keep the cursor/page center pinned
    // while the perspective camera changes scale.
    for (let pass = 0; pass < 3; pass += 1) {
      const projected = this.projectWorldToScreen(anchorWorld);
      const dx = targetScreen.x - projected.x;
      const dy = targetScreen.y - projected.y;
      if (Math.abs(dx) < 0.2 && Math.abs(dy) < 0.2) break;
      const worldPerPixel = this.worldPerPixelAt(anchorWorld);
      this.panX -= dx * worldPerPixel;
      this.panY += dy * worldPerPixel;
      this.clampPan();
      this.setCameraTransform();
    }
    this.applyView();
  }

  zoomIn(): void {
    this.zoomBy(1.22);
  }

  zoomOut(): void {
    this.zoomBy(1 / 1.22);
  }

  focusPage(side: 'left' | 'right'): void {
    this.compactSide = side;
    if (!this.compactView) return;
    this.panX = 0;
    this.panY = 0;
    this.applyView();
  }

  resetView(): void {
    this.zoom = MIN_ZOOM;
    this.panX = 0;
    this.panY = 0;
    this.panning = false;
    this.panPointerId = null;
    this.eventRoot.classList.remove('is-panning');
    this.applyView();
  }

  setPanMode(enabled: boolean): void {
    this.panMode = enabled;
    if (!enabled) {
      this.panning = false;
      this.panPointerId = null;
      this.eventRoot.classList.remove('is-panning');
    }
  }

  private onWheel(event: WheelEvent): void {
    if (this.disposed || event.deltaY === 0) return;
    if (this.turning) {
      event.preventDefault();
      return;
    }
    const unit =
      event.deltaMode === WheelEvent.DOM_DELTA_LINE
        ? 16
        : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
          ? this.container.clientHeight
          : 1;
    const factor = Math.exp(-event.deltaY * unit * 0.0015);
    const nextZoom = THREE.MathUtils.clamp(this.zoom * factor, MIN_ZOOM, MAX_ZOOM);
    if (Math.abs(nextZoom - this.zoom) < 0.0005) {
      // The page sheet swallows the native wheel event in vertical writing
      // mode; at the zoom boundary, scroll the document explicitly instead.
      event.preventDefault();
      window.scrollBy(0, event.deltaY * unit);
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.zoomBy(factor, { x: event.clientX, y: event.clientY });
  }

  private onPanStart(event: PointerEvent): void {
    if (
      this.disposed ||
      this.turning ||
      !this.panMode ||
      this.zoom <= MIN_ZOOM + 0.001 ||
      event.button !== 0
    ) {
      return;
    }
    const target = event.target;
    if (target instanceof Element && target.closest('button, a, input, textarea')) {
      return;
    }
    event.preventDefault();
    this.panning = true;
    this.panPointerId = event.pointerId;
    this.panLastX = event.clientX;
    this.panLastY = event.clientY;
    this.eventRoot.classList.add('is-panning');
    this.eventRoot.setPointerCapture?.(event.pointerId);
  }

  private onPanMove(event: PointerEvent): void {
    if (!this.panning || this.panPointerId !== event.pointerId) return;
    event.preventDefault();
    const dx = event.clientX - this.panLastX;
    const dy = event.clientY - this.panLastY;
    this.panLastX = event.clientX;
    this.panLastY = event.clientY;
    if (!dx && !dy) return;
    const worldPerPixel = this.worldPerPixelAt(this.activePageCenterWorld());
    this.panX -= dx * worldPerPixel;
    this.panY += dy * worldPerPixel;
    this.clampPan();
    this.applyView();
  }

  private onPanEnd(event: PointerEvent): void {
    if (this.panPointerId !== event.pointerId) return;
    this.panning = false;
    this.panPointerId = null;
    this.eventRoot.classList.remove('is-panning');
    if (this.eventRoot.hasPointerCapture(event.pointerId)) {
      this.eventRoot.releasePointerCapture(event.pointerId);
    }
  }

  private projectedPageQuad(
    page: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>,
  ): Array<{ x: number; y: number }> {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height) return [];
    this.bookGroup.updateMatrixWorld(true);
    this.camera.updateMatrixWorld(true);

    const halfW = PAGE_WIDTH / 2;
    const halfH = PAGE_HEIGHT / 2;
    const localPoints = [
      new THREE.Vector3(-halfW, halfH, 0),
      new THREE.Vector3(halfW, halfH, 0),
      new THREE.Vector3(halfW, -halfH, 0),
      new THREE.Vector3(-halfW, -halfH, 0),
    ];
    return localPoints.map((point) => {
      const world = page.localToWorld(point.clone());
      const ndc = world.project(this.camera);
      return {
        x: (ndc.x * 0.5 + 0.5) * width,
        y: (-ndc.y * 0.5 + 0.5) * height,
      };
    });
  }

  updateOverlayTransform(): void {
    if (!this.options.onOverlayTransform) return;
    const leftPoints = this.projectedPageQuad(this.leftPage);
    const rightPoints = this.projectedPageQuad(this.rightPage);
    this.options.onOverlayTransform({
      left: pageQuadTransform(WRITING_PAGE_WIDTH, WRITING_PAGE_HEIGHT, leftPoints),
      right: pageQuadTransform(WRITING_PAGE_WIDTH, WRITING_PAGE_HEIGHT, rightPoints),
    });
  }

  startTurn(options: BookTurnOptions): boolean {
    if (
      this.turning ||
      !this.project ||
      this.disposed ||
      !this.leftPage ||
      !this.rightPage
    ) {
      return false;
    }
    this.turning = true;
    this.leafComplete = options.onComplete;
    this.leafSwapDone = false;
    this.turnDuration = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ? 80
      : TURN_DURATION;

    const isNext = options.direction === 'next';
    const currentLeftPage = this.pageSpec(this.pageIndex - 1);
    const currentRightPage = this.pageSpec(this.pageIndex);
    const nextLeftPage = options.targetLeft;
    const nextRightPage = options.target;

    // A physical leaf has two sides. Turning right-to-left shows the current
    // recto first, then its verso; turning back shows the inverse sequence.
    const frontPage = isNext ? currentRightPage : currentLeftPage;
    const front = this.createPageTexture(frontPage, isNext ? 'right' : 'left');
    const swapPage = isNext ? nextLeftPage : nextRightPage;
    const swap = this.createPageTexture(
      swapPage,
      isNext ? 'left' : 'right',
    );
    this.leafFrontTexture = front.texture;

    // The destination spread waits underneath the moving leaf. The side it
    // covers keeps the old page until the leaf passes the vertical midpoint.
    if (isNext) {
      this.replaceBaseTexture('right', this.createPageTexture(nextRightPage, 'right').texture);
    } else {
      this.replaceBaseTexture('left', this.createPageTexture(nextLeftPage, 'left').texture);
    }

    const backCanvas = mirrorPageCanvas(swap.canvas);
    this.leafBackTexture = new THREE.CanvasTexture(backCanvas);
    this.leafBackTexture.colorSpace = THREE.SRGBColorSpace;
    this.leafBackTexture.anisotropy = this.maxAnisotropy;
    this.leafBackTexture.minFilter = THREE.LinearMipmapLinearFilter;
    this.leafBackTexture.magFilter = THREE.LinearFilter;
    this.leafBackTexture.needsUpdate = true;

    const shadowTexture = createTurnShadowTexture();
    const shadowMaterial = new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(PAGE_WIDTH, PAGE_HEIGHT),
      shadowMaterial,
    );
    shadow.layers.set(TURN_LEAF_LAYER);
    shadow.position.set(
      options.direction === 'next'
        ? -(PAGE_WIDTH + PAGE_GAP) / 2
        : (PAGE_WIDTH + PAGE_GAP) / 2,
      0,
      PAGE_Z + 0.025,
    );
    shadow.scale.x = options.direction === 'next' ? 1 : -1;
    shadow.renderOrder = 1;
    this.leafShadow = shadow;
    this.bookGroup.add(shadow);

    const leafTexture = this.leafFrontTexture;
    const frontMaterial = new THREE.MeshBasicMaterial({
      map: leafTexture,
      side: THREE.FrontSide,
      toneMapped: false,
    });
    const backMaterial = new THREE.MeshBasicMaterial({
      map: this.leafBackTexture,
      side: THREE.BackSide,
      toneMapped: false,
    });

    const segmentsX = 34;
    const segmentsY = 8;
    const geometry = new THREE.PlaneGeometry(PAGE_WIDTH, PAGE_HEIGHT, segmentsX, segmentsY);
    const index = geometry.getIndex();
    if (index) {
      const indices = Array.from(index.array) as number[];
      const duplicated = [...indices, ...indices];
      geometry.setIndex(duplicated);
      geometry.clearGroups();
      geometry.addGroup(0, indices.length, 0);
      geometry.addGroup(indices.length, indices.length, 1);
    }
    this.leafBasePositions = (geometry.attributes.position.array as Float32Array).slice();

    const leaf = new THREE.Mesh(geometry, [frontMaterial, backMaterial]);
    leaf.layers.set(TURN_LEAF_LAYER);
    leaf.frustumCulled = false;
    leaf.renderOrder = 2;
    leaf.position.x =
      options.direction === 'next'
        ? (PAGE_WIDTH + PAGE_GAP) / 2
        : -(PAGE_WIDTH + PAGE_GAP) / 2;
    leaf.position.z = PAGE_Z + 0.055;
    leaf.rotation.y = 0;

    const pivot = new THREE.Group();
    pivot.add(leaf);
    this.bookGroup.add(pivot);
    this.leafPivot = pivot;
    this.leafMesh = leaf;
    this.leafTurnStart = 0;
    this.render();

    const tick = (now: number) => {
      if (!this.turning || this.disposed) return;
      if (!this.leafTurnStart) {
        // The first turn frame is deliberately shown at rest. Start the clock
        // only after that expensive first draw, otherwise slow GPUs can skip
        // the whole content-bearing part of the flip on the very next frame.
        this.leafTurnStart = performance.now();
        this.leafAnimationFrame = window.requestAnimationFrame(tick);
        return;
      }
      const progress = Math.min(1, (now - this.leafTurnStart) / this.turnDuration);
      const eased = easeInOutSine(progress);
      pivot.rotation.y = (options.direction === 'next' ? -1 : 1) * Math.PI * eased;
      this.deformLeaf(progress);
      // Recede slightly along the binding depth instead of shrinking. This
      // preserves perspective while keeping the near-vertical leaf in frame.
      pivot.position.z = -0.1 * Math.sin(progress * Math.PI);
      // A sheet catches less light as it stands up; keep the effect subtle so
      // the printed ink remains readable while the page is in motion.
      const shade = 0.86 + 0.14 * Math.abs(Math.cos(Math.PI * eased));
      frontMaterial.color.setRGB(shade, shade * 0.995, shade * 0.982);
      backMaterial.color.setRGB(shade, shade * 0.995, shade * 0.982);
      if (this.leafShadow) {
        const shadowLift = Math.sin(progress * Math.PI);
        this.leafShadow.material.opacity = shadowLift * 0.55;
        this.leafShadow.scale.y = 0.94 + shadowLift * 0.06;
      }
      if (!this.leafSwapDone && progress >= 0.58) {
        this.leafSwapDone = true;
        this.replaceBaseTexture(isNext ? 'left' : 'right', swap.texture);
        this.render();
      }
      // The base spread is static for most of a turn. Rendering it again for
      // every animation frame doubled GPU work and was the main source of
      // stutter on integrated graphics.
      this.renderTurnLayer();
      if (progress < 1) {
        this.leafAnimationFrame = window.requestAnimationFrame(tick);
        return;
      }
      this.finishTurn();
    };
    this.leafAnimationFrame = window.requestAnimationFrame(tick);
    return true;
  }

  private deformLeaf(progress: number): void {
    if (!this.leafMesh || !this.leafBasePositions) return;
    const position = this.leafMesh.geometry.attributes.position as THREE.BufferAttribute;
    const base = this.leafBasePositions;
    const bend = Math.sin(progress * Math.PI) * 0.095;
    const twist = Math.sin(progress * Math.PI) * 0.02;
    for (let index = 0; index < position.count; index += 1) {
      const offset = index * 3;
      const x = base[offset];
      const y = base[offset + 1];
      const u = x / PAGE_WIDTH + 0.5;
      const v = y / PAGE_HEIGHT + 0.5;
      position.setXYZ(
        index,
        x,
        y,
        Math.sin(Math.PI * u) * bend + Math.sin(Math.PI * v) * twist,
      );
    }
    position.needsUpdate = true;
    this.leafMesh.geometry.computeBoundingSphere();
  }

  private finishTurn(): void {
    const complete = this.leafComplete;
    const frontTexture = this.leafFrontTexture;
    this.leafComplete = null;
    this.turning = false;
    this.removeLeaf();
    if (
      frontTexture &&
      frontTexture !== this.leftTexture &&
      frontTexture !== this.rightTexture
    ) {
      frontTexture.dispose();
    }
    this.render();
    this.updateOverlayTransform();
    complete?.();
  }

  private removeLeaf(): void {
    if (this.leafAnimationFrame) {
      window.cancelAnimationFrame(this.leafAnimationFrame);
      this.leafAnimationFrame = 0;
    }
    if (this.leafPivot) {
      this.bookGroup.remove(this.leafPivot);
      this.leafPivot = null;
    }
    if (this.leafShadow) {
      this.bookGroup.remove(this.leafShadow);
      this.leafShadow.geometry.dispose();
      this.leafShadow.material.map?.dispose();
      this.leafShadow.material.dispose();
      this.leafShadow = null;
    }
    if (this.leafMesh) {
      this.leafMesh.geometry.dispose();
      const materials = Array.isArray(this.leafMesh.material)
        ? this.leafMesh.material
        : [this.leafMesh.material];
      for (const material of materials) {
        material.dispose();
      }
      this.leafMesh = null;
    }
    if (this.leafBackTexture) {
      this.leafBackTexture.dispose();
      this.leafBackTexture = null;
    }
    this.leafBasePositions = null;
    this.leafFrontTexture = null;
    this.turnRenderer.clear();
  }

  private render(): void {
    if (this.disposed) return;
    this.camera.layers.set(BOOK_LAYER);
    this.renderer.render(this.scene, this.camera);
    this.renderTurnLayer();
  }

  private renderTurnLayer(): void {
    if (this.disposed) return;
    if (this.leafMesh) {
      this.camera.layers.set(TURN_LEAF_LAYER);
      this.turnRenderer.render(this.scene, this.camera);
      this.camera.layers.set(BOOK_LAYER);
    }
  }

  dispose(): void {
    this.disposed = true;
    this.resizeObserver.disconnect();
    this.eventRoot.removeEventListener('wheel', this.handleWheel);
    this.eventRoot.removeEventListener('pointerdown', this.handlePointerDown);
    this.eventRoot.removeEventListener('pointermove', this.handlePointerMove);
    this.eventRoot.removeEventListener('pointerup', this.handlePointerEnd);
    this.eventRoot.removeEventListener('pointercancel', this.handlePointerEnd);
    this.eventRoot.classList.remove('is-panning');
    if (this.leafAnimationFrame) window.cancelAnimationFrame(this.leafAnimationFrame);
    const leafFront = this.leafFrontTexture;
    this.removeLeaf();
    if (leafFront && leafFront !== this.leftTexture && leafFront !== this.rightTexture) {
      leafFront.dispose();
    }
    this.leftTexture?.dispose();
    this.rightTexture?.dispose();
    this.shadowTexture.dispose();
    for (const texture of this.pageEdgeTextures) texture.dispose();
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material)
          ? object.material
          : [object.material];
        for (const material of materials) {
          material.dispose();
        }
      } else if (object instanceof THREE.LineSegments) {
        object.geometry.dispose();
        const materials = Array.isArray(object.material)
          ? object.material
          : [object.material];
        for (const material of materials) material.dispose();
      }
    });
    this.turnRenderer.dispose();
    this.turnRenderer.domElement.remove();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
