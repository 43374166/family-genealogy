import '../models/family_member.dart';

class ApiUser {
  const ApiUser({
    required this.id,
    required this.displayName,
    required this.loginName,
    required this.status,
    this.phone = '',
    this.termsAccepted = false,
  });

  final String id;
  final String displayName;
  final String loginName;
  final String status;
  final String phone;
  final bool termsAccepted;

  factory ApiUser.fromJson(Map<String, dynamic> json) {
    return ApiUser(
      id: _string(json['id']),
      displayName: _string(json['displayName']),
      loginName: _string(json['loginName']),
      status: _string(json['status']),
      phone: _string(json['phone']),
      termsAccepted: json['termsAccepted'] == true,
    );
  }
}

class ApiMembership {
  const ApiMembership({
    required this.id,
    required this.role,
    required this.status,
    this.personId,
    this.joinedAt,
  });

  final String id;
  final String role;
  final String status;
  final String? personId;
  final DateTime? joinedAt;

  factory ApiMembership.fromJson(Map<String, dynamic> json) {
    return ApiMembership(
      id: _string(json['id']),
      role: _string(json['role']),
      status: _string(json['status']),
      personId: _nullableString(json['personId']),
      joinedAt: DateTime.tryParse(_string(json['joinedAt'])),
    );
  }

  String get roleLabel => switch (role) {
    'owner' => '族长',
    'admin' => '管理员',
    _ => '普通成员',
  };

  bool get canReview => role == 'owner' || role == 'admin';
}

class ApiFamily {
  const ApiFamily({
    required this.id,
    required this.name,
    required this.surname,
    required this.motto,
    required this.region,
    required this.description,
    required this.status,
    required this.memberCount,
    required this.branchCount,
    required this.version,
  });

  final String id;
  final String name;
  final String surname;
  final String motto;
  final String region;
  final String description;
  final String status;
  final int memberCount;
  final int branchCount;
  final int version;

  factory ApiFamily.fromJson(Map<String, dynamic> json) {
    return ApiFamily(
      id: _string(json['id']),
      name: _string(json['name']),
      surname: _string(json['surname']),
      motto: _string(json['motto']),
      region: _string(json['region']),
      description: _string(json['description']),
      status: _string(json['status']),
      memberCount: _int(json['memberCount']),
      branchCount: _int(json['branchCount']),
      version: _int(json['version']),
    );
  }
}

class ApiBranch {
  const ApiBranch({
    required this.id,
    required this.name,
    this.parentId,
    this.sortOrder = 0,
  });

  final String id;
  final String? parentId;
  final String name;
  final int sortOrder;

  factory ApiBranch.fromJson(Map<String, dynamic> json) {
    return ApiBranch(
      id: _string(json['id']),
      name: _string(json['name']),
      parentId: _nullableString(json['parentId']),
      sortOrder: _int(json['sortOrder']),
    );
  }
}

class ApiInvite {
  const ApiInvite({
    required this.id,
    required this.code,
    required this.role,
    required this.branchName,
    required this.maxUses,
    required this.usedCount,
    required this.expiresAt,
    required this.status,
  });

  final String id;
  final String code;
  final String role;
  final String branchName;
  final int maxUses;
  final int usedCount;
  final DateTime? expiresAt;
  final String status;

  factory ApiInvite.fromJson(Map<String, dynamic> json) {
    return ApiInvite(
      id: _string(json['id']),
      code: _string(json['code']),
      role: _string(json['role'], fallback: 'member'),
      branchName: _string(json['branchName']),
      maxUses: _int(json['maxUses'], fallback: 1),
      usedCount: _int(json['usedCount']),
      expiresAt: DateTime.tryParse(_string(json['expiresAt'])),
      status: _string(json['status'], fallback: 'active'),
    );
  }
}

class ApiInvitePage {
  const ApiInvitePage({required this.items});

  final List<ApiInvite> items;

  factory ApiInvitePage.fromJson(Map<String, dynamic> json) {
    return ApiInvitePage(items: _list(json['items'], ApiInvite.fromJson));
  }
}

class ApiBindingRequest {
  const ApiBindingRequest({
    required this.id,
    required this.requesterName,
    required this.personId,
    required this.personName,
    required this.status,
    required this.reviewNote,
    required this.submittedAt,
    this.reviewedAt,
  });

  final String id;
  final String requesterName;
  final String personId;
  final String personName;
  final String status;
  final String reviewNote;
  final DateTime? submittedAt;
  final DateTime? reviewedAt;

  bool get isPending => status == 'pending';
  bool get isApproved => status == 'approved';
  bool get isRejected => status == 'rejected';

  factory ApiBindingRequest.fromJson(Map<String, dynamic> json) {
    return ApiBindingRequest(
      id: _string(json['id']),
      requesterName: _string(json['requesterName']),
      personId: _string(json['personId']),
      personName: _string(json['personName']),
      status: _string(json['status'], fallback: 'pending'),
      reviewNote: _string(json['reviewNote']),
      submittedAt: DateTime.tryParse(_string(json['submittedAt'])),
      reviewedAt: DateTime.tryParse(_string(json['reviewedAt'])),
    );
  }
}

class ApiBindingRequestPage {
  const ApiBindingRequestPage({required this.items});

  final List<ApiBindingRequest> items;

  factory ApiBindingRequestPage.fromJson(Map<String, dynamic> json) {
    return ApiBindingRequestPage(
      items: _list(json['items'], ApiBindingRequest.fromJson),
    );
  }
}

class ApiGenerationNameSet {
  const ApiGenerationNameSet({required this.items, required this.poem});

  final List<ApiGenerationName> items;
  final String poem;

  factory ApiGenerationNameSet.fromJson(Map<String, dynamic> json) {
    return ApiGenerationNameSet(
      items: (json['items'] as List<dynamic>? ?? [])
          .whereType<Map<String, dynamic>>()
          .map(ApiGenerationName.fromJson)
          .toList(),
      poem: _string(json['poem']),
    );
  }
}

class ApiGenerationName {
  const ApiGenerationName({required this.generationNo, required this.name});

  final int generationNo;
  final String name;

  factory ApiGenerationName.fromJson(Map<String, dynamic> json) {
    return ApiGenerationName(
      generationNo: _int(json['generationNo']),
      name: _string(json['name']),
    );
  }

  Map<String, dynamic> toJson() => {'generationNo': generationNo, 'name': name};
}

class ApiAnniversary {
  const ApiAnniversary({
    required this.personId,
    required this.fullName,
    required this.kind,
    required this.date,
    required this.daysUntil,
    required this.solarText,
    required this.lunarText,
    this.age,
    this.isLunar = false,
  });

  final String personId;
  final String fullName;
  final String kind;
  final String date;
  final int daysUntil;
  final String solarText;
  final String lunarText;
  final int? age;
  final bool isLunar;

  bool get isBirthday => kind == 'birthday';

  factory ApiAnniversary.fromJson(Map<String, dynamic> json) {
    return ApiAnniversary(
      personId: _string(json['personId']),
      fullName: _string(json['fullName']),
      kind: _string(json['kind'], fallback: 'birthday'),
      date: _string(json['date']),
      daysUntil: _int(json['daysUntil']),
      solarText: _string(json['solarText']),
      lunarText: _string(json['lunarText']),
      age: _nullableInt(json['age']),
      isLunar: json['isLunar'] == true,
    );
  }
}

class ApiFamilyAccount {
  const ApiFamilyAccount({
    required this.userId,
    required this.loginName,
    required this.displayName,
    required this.role,
    required this.personName,
  });

  final String userId;
  final String loginName;
  final String displayName;
  final String role;
  final String personName;

  factory ApiFamilyAccount.fromJson(Map<String, dynamic> json) {
    return ApiFamilyAccount(
      userId: _string(json['userId']),
      loginName: _string(json['loginName']),
      displayName: _string(json['displayName']),
      role: _string(json['role'], fallback: 'member'),
      personName: _string(json['personName']),
    );
  }
}

class ApiFamilyAccountPage {
  const ApiFamilyAccountPage({required this.items});

  final List<ApiFamilyAccount> items;

  factory ApiFamilyAccountPage.fromJson(Map<String, dynamic> json) {
    return ApiFamilyAccountPage(
      items: _list(json['items'], ApiFamilyAccount.fromJson),
    );
  }
}

class ApiBranchAdminGrant {
  const ApiBranchAdminGrant({
    required this.id,
    required this.userId,
    required this.displayName,
    required this.loginName,
    required this.branchId,
    required this.branchName,
    required this.includeDescendants,
    required this.createdAt,
  });

  final String id;
  final String userId;
  final String displayName;
  final String loginName;
  final String branchId;
  final String branchName;
  final bool includeDescendants;
  final DateTime? createdAt;

  factory ApiBranchAdminGrant.fromJson(Map<String, dynamic> json) {
    return ApiBranchAdminGrant(
      id: _string(json['id']),
      userId: _string(json['userId']),
      displayName: _string(json['displayName']),
      loginName: _string(json['loginName']),
      branchId: _string(json['branchId']),
      branchName: _string(json['branchName']),
      includeDescendants: json['includeDescendants'] == true,
      createdAt: DateTime.tryParse(_string(json['createdAt'])),
    );
  }
}

class ApiBranchAdminGrantPage {
  const ApiBranchAdminGrantPage({required this.items});

  final List<ApiBranchAdminGrant> items;

  factory ApiBranchAdminGrantPage.fromJson(Map<String, dynamic> json) {
    return ApiBranchAdminGrantPage(
      items: _list(json['items'], ApiBranchAdminGrant.fromJson),
    );
  }
}

class ApiNotification {
  const ApiNotification({
    required this.id,
    required this.kind,
    required this.title,
    required this.body,
    required this.targetType,
    required this.targetId,
    required this.isRead,
    required this.createdAt,
  });

  final int id;
  final String kind;
  final String title;
  final String body;
  final String targetType;
  final String targetId;
  final bool isRead;
  final DateTime? createdAt;

  factory ApiNotification.fromJson(Map<String, dynamic> json) {
    return ApiNotification(
      id: _int(json['id']),
      kind: _string(json['kind']),
      title: _string(json['title']),
      body: _string(json['body']),
      targetType: _string(json['targetType']),
      targetId: _string(json['targetId']),
      isRead: json['isRead'] == true,
      createdAt: DateTime.tryParse(_string(json['createdAt'])),
    );
  }
}

class ApiNotificationPage {
  const ApiNotificationPage({required this.items, required this.unreadCount});

  final List<ApiNotification> items;
  final int unreadCount;

  factory ApiNotificationPage.fromJson(Map<String, dynamic> json) {
    return ApiNotificationPage(
      items: _list(json['items'], ApiNotification.fromJson),
      unreadCount: _int(json['unreadCount']),
    );
  }
}

class ApiStory {
  const ApiStory({
    required this.id,
    required this.authorUserId,
    required this.authorName,
    required this.personId,
    required this.personName,
    required this.title,
    required this.body,
    required this.createdAt,
    required this.updatedAt,
    this.photos = const [],
  });

  final String id;
  final String authorUserId;
  final String authorName;
  final String? personId;
  final String personName;
  final String title;
  final String body;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  final List<ApiPhoto> photos;

  factory ApiStory.fromJson(Map<String, dynamic> json) {
    return ApiStory(
      id: _string(json['id']),
      authorUserId: _string(json['authorUserId']),
      authorName: _string(json['authorName']),
      personId: _nullableString(json['personId']),
      personName: _string(json['personName']),
      title: _string(json['title']),
      body: _string(json['body']),
      createdAt: DateTime.tryParse(_string(json['createdAt'])),
      updatedAt: DateTime.tryParse(_string(json['updatedAt'])),
      photos: _list(json['photos'], ApiPhoto.fromJson),
    );
  }
}

class ApiStoryPage {
  const ApiStoryPage({required this.items});

  final List<ApiStory> items;

  factory ApiStoryPage.fromJson(Map<String, dynamic> json) {
    return ApiStoryPage(items: _list(json['items'], ApiStory.fromJson));
  }
}

class ApiActivity {
  const ApiActivity({
    required this.id,
    required this.actorName,
    required this.summary,
    required this.detail,
    required this.kind,
    required this.needsReview,
    required this.createdAt,
  });

  final int id;
  final String actorName;
  final String summary;
  final String detail;
  final String kind;
  final bool needsReview;
  final DateTime? createdAt;

  factory ApiActivity.fromJson(Map<String, dynamic> json) {
    return ApiActivity(
      id: _int(json['id']),
      actorName: _string(json['actorName']),
      summary: _string(json['summary']),
      detail: _string(json['detail']),
      kind: _string(json['kind']),
      needsReview: json['needsReview'] == true,
      createdAt: DateTime.tryParse(_string(json['createdAt'])),
    );
  }
}

class ApiActivityPage {
  const ApiActivityPage({required this.items});

  final List<ApiActivity> items;

  factory ApiActivityPage.fromJson(Map<String, dynamic> json) {
    return ApiActivityPage(items: _list(json['items'], ApiActivity.fromJson));
  }
}

class ApiPhoto {
  const ApiPhoto({
    required this.id,
    required this.personId,
    required this.personName,
    required this.uploadedByUserId,
    required this.uploadedByName,
    required this.caption,
    required this.contentPath,
    required this.createdAt,
    required this.takenAt,
    this.persons = const [],
  });

  final String id;
  final String? personId;
  final String personName;
  final String uploadedByUserId;
  final String uploadedByName;
  final String caption;
  final String contentPath;
  final DateTime? createdAt;
  final DateTime? takenAt;
  final List<ApiPhotoPerson> persons;

  List<String> get personIds =>
      persons.map((person) => person.personId).toList(growable: false);

  List<String> get personNames =>
      persons.map((person) => person.fullName).toList(growable: false);

  String get displayPersonNames =>
      personNames.isEmpty ? personName : personNames.join('、');

  factory ApiPhoto.fromJson(Map<String, dynamic> json) {
    return ApiPhoto(
      id: _string(json['id']),
      personId: _nullableString(json['personId']),
      personName: _string(json['personName']),
      uploadedByUserId: _string(json['uploadedByUserId']),
      uploadedByName: _string(json['uploadedByName']),
      caption: _string(json['caption']),
      contentPath: _string(json['contentPath']),
      createdAt: DateTime.tryParse(_string(json['createdAt'])),
      takenAt: DateTime.tryParse(_string(json['takenAt'])),
      persons: _list(json['persons'], ApiPhotoPerson.fromJson),
    );
  }
}

class ApiPhotoPerson {
  const ApiPhotoPerson({required this.personId, required this.fullName});

  final String personId;
  final String fullName;

  factory ApiPhotoPerson.fromJson(Map<String, dynamic> json) {
    return ApiPhotoPerson(
      personId: _string(json['personId']),
      fullName: _string(json['fullName']),
    );
  }
}

class ApiPhotoPage {
  const ApiPhotoPage({required this.items});

  final List<ApiPhoto> items;

  factory ApiPhotoPage.fromJson(Map<String, dynamic> json) {
    return ApiPhotoPage(items: _list(json['items'], ApiPhoto.fromJson));
  }
}

class ApiImportPackage {
  const ApiImportPackage({
    required this.code,
    required this.sourceFamilyName,
    required this.rootName,
    required this.personCount,
    required this.relationshipCount,
    required this.expiresAt,
  });

  final String code;
  final String sourceFamilyName;
  final String rootName;
  final int personCount;
  final int relationshipCount;
  final DateTime? expiresAt;

  factory ApiImportPackage.fromJson(Map<String, dynamic> json) {
    return ApiImportPackage(
      code: _string(json['code']),
      sourceFamilyName: _string(json['sourceFamilyName']),
      rootName: _string(json['rootName']),
      personCount: _int(json['personCount']),
      relationshipCount: _int(json['relationshipCount']),
      expiresAt: DateTime.tryParse(_string(json['expiresAt'])),
    );
  }
}

class ApiImportPersonPreview {
  const ApiImportPersonPreview({
    required this.fullName,
    required this.generationNo,
    required this.relation,
  });

  final String fullName;
  final int generationNo;
  final String relation;

  factory ApiImportPersonPreview.fromJson(Map<String, dynamic> json) {
    return ApiImportPersonPreview(
      fullName: _string(json['fullName']),
      generationNo: _int(json['generationNo']),
      relation: _string(json['relation']),
    );
  }
}

class ApiImportPreview {
  const ApiImportPreview({
    required this.code,
    required this.sourceFamilyName,
    required this.rootName,
    required this.personCount,
    required this.relationshipCount,
    required this.expiresAt,
    required this.persons,
  });

  final String code;
  final String sourceFamilyName;
  final String rootName;
  final int personCount;
  final int relationshipCount;
  final DateTime? expiresAt;
  final List<ApiImportPersonPreview> persons;

  factory ApiImportPreview.fromJson(Map<String, dynamic> json) {
    return ApiImportPreview(
      code: _string(json['code']),
      sourceFamilyName: _string(json['sourceFamilyName']),
      rootName: _string(json['rootName']),
      personCount: _int(json['personCount']),
      relationshipCount: _int(json['relationshipCount']),
      expiresAt: DateTime.tryParse(_string(json['expiresAt'])),
      persons: _list(json['persons'], ApiImportPersonPreview.fromJson),
    );
  }
}

class ApiImportResult {
  const ApiImportResult({
    required this.sourceFamilyName,
    required this.personCount,
    required this.rootName,
    required this.rootGeneration,
  });

  final String sourceFamilyName;
  final int personCount;
  final String rootName;
  final int rootGeneration;

  factory ApiImportResult.fromJson(Map<String, dynamic> json) {
    return ApiImportResult(
      sourceFamilyName: _string(json['sourceFamilyName']),
      personCount: _int(json['personCount']),
      rootName: _string(json['rootName']),
      rootGeneration: _int(json['rootGeneration']),
    );
  }
}

class ApiRegistration {
  const ApiRegistration({required this.user, required this.family});

  final ApiUser user;
  final ApiFamily family;

  factory ApiRegistration.fromJson(Map<String, dynamic> json) {
    return ApiRegistration(
      user: ApiUser.fromJson(_map(json['user'])),
      family: ApiFamily.fromJson(_map(json['family'])),
    );
  }
}

class ApiBranchPage {
  const ApiBranchPage({required this.items});

  final List<ApiBranch> items;

  factory ApiBranchPage.fromJson(Map<String, dynamic> json) {
    return ApiBranchPage(items: _list(json['items'], ApiBranch.fromJson));
  }
}

class ApiPartialDate {
  const ApiPartialDate({
    this.year,
    this.month,
    this.day,
    this.calendar,
    this.isLeapMonth = false,
    this.text = '',
  });

  final int? year;
  final int? month;
  final int? day;
  final String? calendar;
  final bool isLeapMonth;
  final String text;

  Map<String, dynamic> toJson({String prefix = ''}) => {
    if (year != null) '${prefix}Year': year,
    if (month != null) '${prefix}Month': month,
    if (day != null) '${prefix}Day': day,
    '${prefix}Calendar': calendar ?? 'gregorian',
    '${prefix}IsLeapMonth': isLeapMonth,
  };

  factory ApiPartialDate.fromJson(Map<String, dynamic> json) {
    return ApiPartialDate(
      year: _nullableInt(json['year']),
      month: _nullableInt(json['month']),
      day: _nullableInt(json['day']),
      calendar: _nullableString(json['calendar']),
      isLeapMonth: json['isLeapMonth'] == true,
      text: _string(json['text']),
    );
  }
}

class ApiPerson {
  const ApiPerson({
    required this.id,
    required this.fullName,
    required this.surname,
    required this.givenName,
    required this.courtesyName,
    required this.alias,
    required this.gender,
    required this.generationNo,
    required this.generationLabel,
    this.generationName = '',
    this.birthOrder,
    this.branchId,
    this.birth,
    this.death,
    required this.lifeStatus,
    required this.status,
    required this.version,
    this.hasAvatar = false,
    this.birthPlace = '',
    this.residence = '',
    this.occupation = '',
    this.education = '',
    this.biography = '',
    this.parents = const [],
    this.siblings = const [],
    this.children = const [],
    this.spouses = const [],
  });

  final String id;
  final String fullName;
  final String surname;
  final String givenName;
  final String courtesyName;
  final String alias;
  final String gender;
  final int generationNo;
  final String generationLabel;
  final String generationName;
  final int? birthOrder;
  final String? branchId;
  final ApiPartialDate? birth;
  final ApiPartialDate? death;
  final String lifeStatus;
  final String status;
  final int version;
  final bool hasAvatar;
  final String birthPlace;
  final String residence;
  final String occupation;
  final String education;
  final String biography;
  final List<ApiRelative> parents;
  final List<ApiRelative> siblings;
  final List<ApiRelative> children;
  final List<ApiRelative> spouses;

  /// Lightweight placeholder for selection lists where only id and name are
  /// already known (for example the people tagged on an existing photo).
  factory ApiPerson.brief({required String id, required String fullName}) {
    return ApiPerson(
      id: id,
      fullName: fullName,
      surname: '',
      givenName: '',
      courtesyName: '',
      alias: '',
      gender: 'unknown',
      generationNo: 0,
      generationLabel: '',
      lifeStatus: 'unknown',
      status: 'active',
      version: 1,
    );
  }

  factory ApiPerson.fromJson(Map<String, dynamic> json) {
    final name = _string(json['fullName']);
    return ApiPerson(
      id: _string(json['id']),
      fullName: name.isEmpty
          ? '${_string(json['surname'])}${_string(json['givenName'])}'
          : name,
      surname: _string(json['surname']),
      givenName: _string(json['givenName']),
      courtesyName: _string(json['courtesyName']),
      alias: _string(json['alias']),
      gender: _string(json['gender'], fallback: 'unknown'),
      generationNo: _int(json['generationNo']),
      generationLabel: _string(json['generationLabel']),
      generationName: _string(json['generationName']),
      birthOrder: _nullableInt(json['birthOrder']),
      branchId: _nullableString(json['branchId']),
      birth: _date(json['birth']),
      death: _date(json['death']),
      lifeStatus: _string(json['lifeStatus'], fallback: 'unknown'),
      status: _string(json['status'], fallback: 'active'),
      version: _int(json['version'], fallback: 1),
      hasAvatar: json['hasAvatar'] == true,
      birthPlace: _string(json['birthPlace']),
      residence: _string(json['residence']),
      occupation: _string(json['occupation']),
      education: _string(json['education']),
      biography: _string(json['biography']),
      parents: _relatives(json['parents']),
      siblings: _relatives(json['siblings']),
      children: _relatives(json['children']),
      spouses: _relatives(json['spouses']),
    );
  }

  FamilyMember toFamilyMember(String familyId, {String generationName = ''}) {
    final aliases = <String>[
      if (courtesyName.isNotEmpty) courtesyName,
      if (alias.isNotEmpty) alias,
    ];
    return FamilyMember(
      id: id,
      familyId: familyId,
      branchId: branchId ?? '',
      name: fullName,
      gender: gender == 'female' ? Gender.female : Gender.male,
      generation: generationNo,
      generationName: generationName.isNotEmpty
          ? generationName
          : this.generationName,
      aliases: aliases,
      birthYear: birth?.year,
      deathYear: death?.year,
      birthPlace: birthPlace.isEmpty ? null : birthPlace,
      residence: residence.isEmpty ? null : residence,
      occupation: occupation.isEmpty ? null : occupation,
      biography: biography.isEmpty ? null : biography,
      hasAvatar: hasAvatar,
      version: version,
    );
  }
}

class ApiRelative {
  const ApiRelative({
    required this.personId,
    required this.fullName,
    required this.relation,
    this.edgeId = '',
  });

  final String personId;
  final String fullName;
  final String relation;
  final String edgeId;

  factory ApiRelative.fromJson(Map<String, dynamic> json) {
    return ApiRelative(
      personId: _string(json['personId']),
      fullName: _string(json['fullName']),
      relation: _string(json['relation']),
      edgeId: _string(json['edgeId']),
    );
  }
}

class ApiParentChildEdge {
  const ApiParentChildEdge({
    required this.id,
    required this.parentId,
    required this.childId,
    required this.parentRole,
    required this.status,
  });

  final String id;
  final String parentId;
  final String childId;
  final String parentRole;
  final String status;

  factory ApiParentChildEdge.fromJson(Map<String, dynamic> json) {
    return ApiParentChildEdge(
      id: _string(json['id']),
      parentId: _string(json['parentId']),
      childId: _string(json['childId']),
      parentRole: _string(json['parentRole']),
      status: _string(json['status']),
    );
  }
}

class ApiSpouseEdge {
  const ApiSpouseEdge({
    required this.id,
    required this.personAId,
    required this.personBId,
    required this.status,
  });

  final String id;
  final String personAId;
  final String personBId;
  final String status;

  factory ApiSpouseEdge.fromJson(Map<String, dynamic> json) {
    return ApiSpouseEdge(
      id: _string(json['id']),
      personAId: _string(json['personAId']),
      personBId: _string(json['personBId']),
      status: _string(json['status']),
    );
  }
}

class ApiFamilyMembership {
  const ApiFamilyMembership({required this.family, required this.membership});

  final ApiFamily family;
  final ApiMembership membership;

  factory ApiFamilyMembership.fromJson(Map<String, dynamic> json) {
    return ApiFamilyMembership(
      family: ApiFamily.fromJson(_map(json['family'])),
      membership: ApiMembership.fromJson(_map(json['membership'])),
    );
  }
}

class ApiMe {
  const ApiMe({
    required this.user,
    required this.membership,
    required this.family,
    this.families = const [],
    this.billing,
  });

  final ApiUser user;
  final ApiMembership membership;
  final ApiFamily family;
  final List<ApiFamilyMembership> families;
  final ApiBillingAccess? billing;

  factory ApiMe.fromJson(Map<String, dynamic> json) {
    final billing = json['billing'];
    return ApiMe(
      user: ApiUser.fromJson(_map(json['user'])),
      membership: ApiMembership.fromJson(_map(json['membership'])),
      family: ApiFamily.fromJson(_map(json['family'])),
      families: _list(json['families'], ApiFamilyMembership.fromJson),
      billing: billing is Map<String, dynamic>
          ? ApiBillingAccess.fromJson(billing)
          : null,
    );
  }
}

class ApiJoinResult {
  const ApiJoinResult({
    required this.me,
    this.archivedFamilies = const [],
    this.mergeRequests = const [],
  });

  final ApiMe me;
  final List<ApiFamily> archivedFamilies;
  final List<ApiFamilyMergeRequest> mergeRequests;

  factory ApiJoinResult.fromJson(Map<String, dynamic> json) {
    return ApiJoinResult(
      me: ApiMe.fromJson(json),
      archivedFamilies: _list(json['archivedFamilies'], ApiFamily.fromJson),
      mergeRequests: _list(
        json['mergeRequests'],
        ApiFamilyMergeRequest.fromJson,
      ),
    );
  }
}

class ApiFamilyMergeRequest {
  const ApiFamilyMergeRequest({
    required this.id,
    required this.sourceFamilyId,
    required this.sourceFamilyName,
    required this.targetFamilyId,
    required this.targetFamilyName,
    required this.requesterUserId,
    required this.requesterName,
    required this.status,
    required this.reviewNote,
    required this.personCount,
    required this.storyCount,
    required this.photoCount,
    required this.createdAt,
    this.reviewedAt,
    this.targetBranchId,
    this.startGeneration,
    this.attachParentId,
    this.selectedPersonIds = const [],
    this.selectedStoryIds = const [],
    this.selectedPhotoIds = const [],
  });

  final String id;
  final String sourceFamilyId;
  final String sourceFamilyName;
  final String targetFamilyId;
  final String targetFamilyName;
  final String requesterUserId;
  final String requesterName;
  final String status;
  final String reviewNote;
  final int personCount;
  final int storyCount;
  final int photoCount;
  final DateTime? createdAt;
  final DateTime? reviewedAt;
  final String? targetBranchId;
  final int? startGeneration;
  final String? attachParentId;
  final List<String> selectedPersonIds;
  final List<String> selectedStoryIds;
  final List<String> selectedPhotoIds;

  bool get isPending => status == 'pending';
  String get statusLabel => switch (status) {
    'pending' => '待处理',
    'approved' => '已合并',
    'rejected' => '已拒绝',
    'cancelled' => '已取消',
    _ => status,
  };

  factory ApiFamilyMergeRequest.fromJson(Map<String, dynamic> json) {
    return ApiFamilyMergeRequest(
      id: _string(json['id']),
      sourceFamilyId: _string(json['sourceFamilyId']),
      sourceFamilyName: _string(json['sourceFamilyName']),
      targetFamilyId: _string(json['targetFamilyId']),
      targetFamilyName: _string(json['targetFamilyName']),
      requesterUserId: _string(json['requesterUserId']),
      requesterName: _string(json['requesterName']),
      status: _string(json['status'], fallback: 'pending'),
      reviewNote: _string(json['reviewNote']),
      personCount: _int(json['personCount']),
      storyCount: _int(json['storyCount']),
      photoCount: _int(json['photoCount']),
      createdAt: DateTime.tryParse(_string(json['createdAt'])),
      reviewedAt: DateTime.tryParse(_string(json['reviewedAt'])),
      targetBranchId: _nullableString(json['targetBranchId']),
      startGeneration: _nullableInt(json['startGeneration']),
      attachParentId: _nullableString(json['attachParentId']),
      selectedPersonIds: _stringList(json['selectedPersonIds']),
      selectedStoryIds: _stringList(json['selectedStoryIds']),
      selectedPhotoIds: _stringList(json['selectedPhotoIds']),
    );
  }
}

class ApiFamilyMergeRequestPage {
  const ApiFamilyMergeRequestPage({required this.items});

  final List<ApiFamilyMergeRequest> items;

  factory ApiFamilyMergeRequestPage.fromJson(Map<String, dynamic> json) {
    return ApiFamilyMergeRequestPage(
      items: _list(json['items'], ApiFamilyMergeRequest.fromJson),
    );
  }
}

class ApiMergePerson {
  const ApiMergePerson({
    required this.id,
    required this.fullName,
    required this.generationNo,
    required this.generationName,
    required this.gender,
    required this.lifeStatus,
    required this.branchName,
    this.birthYear,
  });

  final String id;
  final String fullName;
  final int generationNo;
  final String generationName;
  final String gender;
  final String lifeStatus;
  final String branchName;
  final int? birthYear;

  factory ApiMergePerson.fromJson(Map<String, dynamic> json) {
    return ApiMergePerson(
      id: _string(json['id']),
      fullName: _string(json['fullName']),
      generationNo: _int(json['generationNo']),
      generationName: _string(json['generationName']),
      gender: _string(json['gender'], fallback: 'unknown'),
      lifeStatus: _string(json['lifeStatus'], fallback: 'unknown'),
      branchName: _string(json['branchName']),
      birthYear: _nullableInt(json['birthYear']),
    );
  }
}

class ApiMergeStory {
  const ApiMergeStory({
    required this.id,
    required this.title,
    required this.personName,
    required this.photoCount,
    required this.createdAt,
  });

  final String id;
  final String title;
  final String personName;
  final int photoCount;
  final DateTime? createdAt;

  factory ApiMergeStory.fromJson(Map<String, dynamic> json) {
    return ApiMergeStory(
      id: _string(json['id']),
      title: _string(json['title']),
      personName: _string(json['personName']),
      photoCount: _int(json['photoCount']),
      createdAt: DateTime.tryParse(_string(json['createdAt'])),
    );
  }
}

class ApiMergePhoto {
  const ApiMergePhoto({
    required this.id,
    required this.caption,
    required this.personNames,
    required this.createdAt,
  });

  final String id;
  final String caption;
  final List<String> personNames;
  final DateTime? createdAt;

  factory ApiMergePhoto.fromJson(Map<String, dynamic> json) {
    return ApiMergePhoto(
      id: _string(json['id']),
      caption: _string(json['caption']),
      personNames: _stringList(json['personNames']),
      createdAt: DateTime.tryParse(_string(json['createdAt'])),
    );
  }
}

class ApiFamilyMergeDetail {
  const ApiFamilyMergeDetail({
    required this.request,
    required this.persons,
    required this.stories,
    required this.photos,
    required this.branches,
    required this.minGeneration,
    required this.maxGeneration,
  });

  final ApiFamilyMergeRequest request;
  final List<ApiMergePerson> persons;
  final List<ApiMergeStory> stories;
  final List<ApiMergePhoto> photos;
  final List<ApiBranch> branches;
  final int minGeneration;
  final int maxGeneration;

  factory ApiFamilyMergeDetail.fromJson(Map<String, dynamic> json) {
    return ApiFamilyMergeDetail(
      request: ApiFamilyMergeRequest.fromJson(_map(json['request'])),
      persons: _list(json['persons'], ApiMergePerson.fromJson),
      stories: _list(json['stories'], ApiMergeStory.fromJson),
      photos: _list(json['photos'], ApiMergePhoto.fromJson),
      branches: _list(json['branches'], ApiBranch.fromJson),
      minGeneration: _int(json['minGeneration']),
      maxGeneration: _int(json['maxGeneration']),
    );
  }
}

class ApiFamilyMergeResult {
  const ApiFamilyMergeResult({
    required this.request,
    required this.importedPersons,
    required this.importedStories,
    required this.importedPhotos,
    required this.sourceArchived,
  });

  final ApiFamilyMergeRequest request;
  final int importedPersons;
  final int importedStories;
  final int importedPhotos;
  final bool sourceArchived;

  factory ApiFamilyMergeResult.fromJson(Map<String, dynamic> json) {
    return ApiFamilyMergeResult(
      request: ApiFamilyMergeRequest.fromJson(_map(json['request'])),
      importedPersons: _int(json['importedPersons']),
      importedStories: _int(json['importedStories']),
      importedPhotos: _int(json['importedPhotos']),
      sourceArchived: json['sourceArchived'] == true,
    );
  }
}

class ApiTree {
  const ApiTree({
    required this.familyId,
    required this.version,
    required this.persons,
    required this.parentChild,
    required this.spouses,
  });

  final String familyId;
  final int version;
  final List<ApiPerson> persons;
  final List<ApiParentChildEdge> parentChild;
  final List<ApiSpouseEdge> spouses;

  factory ApiTree.fromJson(Map<String, dynamic> json) {
    return ApiTree(
      familyId: _string(json['familyId']),
      version: _int(json['version'], fallback: 1),
      persons: _list(json['persons'], ApiPerson.fromJson),
      parentChild: _list(json['parentChild'], ApiParentChildEdge.fromJson),
      spouses: _list(json['spouses'], ApiSpouseEdge.fromJson),
    );
  }
}

class ApiEditChanges {
  const ApiEditChanges({
    this.birthPlace,
    this.residence,
    this.occupation,
    this.education,
    this.biography,
  });

  final String? birthPlace;
  final String? residence;
  final String? occupation;
  final String? education;
  final String? biography;

  bool get isEmpty =>
      birthPlace == null &&
      residence == null &&
      occupation == null &&
      education == null &&
      biography == null;

  List<String> get fieldKeys => [
    if (birthPlace != null) 'birthPlace',
    if (residence != null) 'residence',
    if (occupation != null) 'occupation',
    if (education != null) 'education',
    if (biography != null) 'biography',
  ];

  Map<String, dynamic> toJson() => {
    if (birthPlace != null) 'birthPlace': birthPlace,
    if (residence != null) 'residence': residence,
    if (occupation != null) 'occupation': occupation,
    if (education != null) 'education': education,
    if (biography != null) 'biography': biography,
  };

  factory ApiEditChanges.fromJson(Map<String, dynamic> json) {
    String? field(String key) {
      final value = json[key];
      if (value is! String) return null;
      // Empty strings are meaningful here: they clear an existing field.
      return value;
    }

    return ApiEditChanges(
      birthPlace: field('birthPlace'),
      residence: field('residence'),
      occupation: field('occupation'),
      education: field('education'),
      biography: field('biography'),
    );
  }

  static String labelFor(String key) => switch (key) {
    'birthPlace' => '籍贯',
    'residence' => '现居地',
    'occupation' => '职业',
    'education' => '教育',
    'biography' => '生平简介',
    _ => key,
  };
}

class ApiEditRequest {
  const ApiEditRequest({
    required this.id,
    required this.requesterName,
    required this.targetPersonId,
    required this.targetName,
    required this.baseVersion,
    required this.changes,
    required this.changedFields,
    required this.requestType,
    required this.payload,
    required this.summary,
    required this.status,
    required this.reviewNote,
    required this.submittedAt,
    this.reviewedAt,
  });

  final String id;
  final String requesterName;
  final String? targetPersonId;
  final String targetName;
  final int? baseVersion;
  final ApiEditChanges changes;
  final List<String> changedFields;
  final String requestType;
  final Map<String, dynamic> payload;
  final String summary;
  final String status;
  final String reviewNote;
  final DateTime? submittedAt;
  final DateTime? reviewedAt;

  bool get isPending => status == 'pending';
  bool get isApproved => status == 'approved';
  bool get isRejected => status == 'rejected';
  String get statusLabel => switch (status) {
    'pending' => '待审核',
    'approved' => '已通过',
    'rejected' => '已拒绝',
    'cancelled' => '已取消',
    _ => status,
  };

  factory ApiEditRequest.fromJson(Map<String, dynamic> json) {
    return ApiEditRequest(
      id: _string(json['id']),
      requesterName: _string(json['requesterName']),
      targetPersonId: _nullableString(json['targetPersonId']),
      targetName: _string(json['targetName']),
      baseVersion: _nullableInt(json['baseVersion']),
      changes: ApiEditChanges.fromJson(_map(json['changes'])),
      changedFields: _stringList(json['changedFields']),
      requestType: _string(json['requestType']),
      payload: _map(json['payload']),
      summary: _string(json['summary']),
      status: _string(json['status'], fallback: 'pending'),
      reviewNote: _string(json['reviewNote']),
      submittedAt: DateTime.tryParse(_string(json['submittedAt'])),
      reviewedAt: DateTime.tryParse(_string(json['reviewedAt'])),
    );
  }
}

class ApiEditRequestPage {
  const ApiEditRequestPage({required this.items});

  final List<ApiEditRequest> items;

  factory ApiEditRequestPage.fromJson(Map<String, dynamic> json) {
    return ApiEditRequestPage(
      items: _list(json['items'], ApiEditRequest.fromJson),
    );
  }
}

class ApiPersonPage {
  const ApiPersonPage({required this.items, this.nextCursor});

  final List<ApiPerson> items;
  final String? nextCursor;

  factory ApiPersonPage.fromJson(Map<String, dynamic> json) {
    return ApiPersonPage(
      items: _list(json['items'], ApiPerson.fromJson),
      nextCursor: _nullableString(json['nextCursor']),
    );
  }
}

class ApiQrLoginContext {
  const ApiQrLoginContext({
    required this.id,
    required this.status,
    required this.requestIp,
    required this.requestCity,
    required this.requestRegion,
    required this.requestDevice,
    this.expiresAt,
    this.scannedAt,
    this.confirmedAt,
  });

  final String id;
  final String status;
  final String requestIp;
  final String requestCity;
  final String requestRegion;
  final String requestDevice;
  final DateTime? expiresAt;
  final DateTime? scannedAt;
  final DateTime? confirmedAt;

  String get locationLabel {
    final city = requestCity.trim();
    final region = requestRegion.trim();
    if (city.isEmpty && region.isEmpty) return 'IP 归属地未知';
    if (city.isEmpty) return region;
    if (region.isEmpty || region == city || region.contains(city)) return city;
    return '$region · $city';
  }

  factory ApiQrLoginContext.fromJson(Map<String, dynamic> json) {
    return ApiQrLoginContext(
      id: _string(json['id']),
      status: _string(json['status'], fallback: 'unknown'),
      requestIp: _string(json['requestIp']),
      requestCity: _string(json['requestCity']),
      requestRegion: _string(json['requestRegion']),
      requestDevice: _string(json['requestDevice']),
      expiresAt: DateTime.tryParse(_string(json['expiresAt'])),
      scannedAt: DateTime.tryParse(_string(json['scannedAt'])),
      confirmedAt: DateTime.tryParse(_string(json['confirmedAt'])),
    );
  }
}

class ApiSession {
  const ApiSession({
    required this.token,
    required this.expiresAt,
    required this.user,
    required this.family,
  });

  final String token;
  final DateTime? expiresAt;
  final ApiUser user;
  final ApiFamily family;

  factory ApiSession.fromJson(Map<String, dynamic> json) {
    return ApiSession(
      token: _string(json['token']),
      expiresAt: DateTime.tryParse(_string(json['expiresAt'])),
      user: ApiUser.fromJson(_map(json['user'])),
      family: ApiFamily.fromJson(_map(json['family'])),
    );
  }
}

class ApiBillingPlan {
  const ApiBillingPlan({
    required this.code,
    required this.name,
    required this.tagline,
    required this.priceCents,
    required this.currency,
    required this.billingMonths,
    required this.peopleLimit,
    required this.memberLimit,
    required this.storageGb,
    required this.features,
    this.recommended = false,
    this.branchAdmin = false,
    this.bookDesign = false,
    this.treeExport = false,
    this.relationNetwork = false,
    this.prioritySupport = false,
    this.customDesign = false,
    this.migrationService = false,
  });

  final String code;
  final String name;
  final String tagline;
  final int priceCents;
  final String currency;
  final int billingMonths;
  final int peopleLimit;
  final int memberLimit;
  final int storageGb;
  final List<String> features;
  final bool recommended;
  final bool branchAdmin;
  final bool bookDesign;
  final bool treeExport;
  final bool relationNetwork;
  final bool prioritySupport;
  final bool customDesign;
  final bool migrationService;

  factory ApiBillingPlan.fromJson(Map<String, dynamic> json) {
    return ApiBillingPlan(
      code: _string(json['code']),
      name: _string(json['name']),
      tagline: _string(json['tagline']),
      priceCents: _int(json['priceCents']),
      currency: _string(json['currency'], fallback: 'CNY'),
      billingMonths: _int(json['billingMonths']),
      peopleLimit: _int(json['peopleLimit']),
      memberLimit: _int(json['memberLimit']),
      storageGb: _int(json['storageGB']),
      features: _stringList(json['features']),
      recommended: json['recommended'] == true,
      branchAdmin: json['branchAdmin'] == true,
      bookDesign: json['bookDesign'] == true,
      treeExport: json['treeExport'] == true,
      relationNetwork: json['relationNetwork'] == true,
      prioritySupport: json['prioritySupport'] == true,
      customDesign: json['customDesign'] == true,
      migrationService: json['migrationService'] == true,
    );
  }
}

class ApiBillingEntitlements {
  const ApiBillingEntitlements({
    required this.peopleLimit,
    required this.memberLimit,
    required this.storageBytes,
    required this.branchAdmin,
    required this.bookDesign,
    required this.treeExport,
    required this.relationNetwork,
    required this.customDesign,
    required this.migrationService,
    required this.prioritySupport,
  });

  final int peopleLimit;
  final int memberLimit;
  final int storageBytes;
  final bool branchAdmin;
  final bool bookDesign;
  final bool treeExport;
  final bool relationNetwork;
  final bool customDesign;
  final bool migrationService;
  final bool prioritySupport;

  factory ApiBillingEntitlements.fromJson(Map<String, dynamic> json) {
    return ApiBillingEntitlements(
      peopleLimit: _int(json['peopleLimit']),
      memberLimit: _int(json['memberLimit']),
      storageBytes: _int(json['storageBytes']),
      branchAdmin: json['branchAdmin'] == true,
      bookDesign: json['bookDesign'] == true,
      treeExport: json['treeExport'] == true,
      relationNetwork: json['relationNetwork'] == true,
      customDesign: json['customDesign'] == true,
      migrationService: json['migrationService'] == true,
      prioritySupport: json['prioritySupport'] == true,
    );
  }
}

class ApiBillingSubscription {
  const ApiBillingSubscription({
    required this.planCode,
    required this.status,
    this.startedAt,
    this.expiresAt,
  });

  final String planCode;
  final String status;
  final DateTime? startedAt;
  final DateTime? expiresAt;

  factory ApiBillingSubscription.fromJson(Map<String, dynamic> json) {
    return ApiBillingSubscription(
      planCode: _string(json['planCode']),
      status: _string(json['status']),
      startedAt: DateTime.tryParse(_string(json['startedAt'])),
      expiresAt: DateTime.tryParse(_string(json['expiresAt'])),
    );
  }
}

class ApiBillingOrder {
  const ApiBillingOrder({
    required this.id,
    required this.planCode,
    required this.amountCents,
    required this.currency,
    required this.provider,
    required this.status,
    required this.createdAt,
    this.paidAt,
    this.checkoutUrl = '',
  });

  final String id;
  final String planCode;
  final int amountCents;
  final String currency;
  final String provider;
  final String status;
  final DateTime? paidAt;
  final DateTime createdAt;
  final String checkoutUrl;

  factory ApiBillingOrder.fromJson(Map<String, dynamic> json) {
    return ApiBillingOrder(
      id: _string(json['id']),
      planCode: _string(json['planCode']),
      amountCents: _int(json['amountCents']),
      currency: _string(json['currency'], fallback: 'CNY'),
      provider: _string(json['provider']),
      status: _string(json['status']),
      paidAt: DateTime.tryParse(_string(json['paidAt'])),
      createdAt:
          DateTime.tryParse(_string(json['createdAt'])) ?? DateTime.now(),
      checkoutUrl: _string(json['checkoutUrl']),
    );
  }

  String get statusLabel => switch (status) {
    'paid' => '已支付',
    'pending' => '待支付',
    'failed' => '支付失败',
    'cancelled' => '已取消',
    'refunded' => '已退款',
    _ => status,
  };
}

class ApiBillingUsage {
  const ApiBillingUsage({
    required this.people,
    required this.members,
    required this.branches,
    required this.storageBytes,
  });

  final int people;
  final int members;
  final int branches;
  final int storageBytes;

  factory ApiBillingUsage.fromJson(Map<String, dynamic> json) {
    return ApiBillingUsage(
      people: _int(json['people']),
      members: _int(json['members']),
      branches: _int(json['branches']),
      storageBytes: _int(json['storageBytes']),
    );
  }
}

class ApiBillingOverview {
  const ApiBillingOverview({
    required this.plan,
    required this.subscription,
    required this.plans,
    required this.usage,
    required this.orders,
    required this.entitlements,
    required this.provider,
    required this.mockPayment,
    required this.realPaymentReady,
    required this.manualPayment,
  });

  final ApiBillingPlan plan;
  final ApiBillingSubscription subscription;
  final List<ApiBillingPlan> plans;
  final ApiBillingUsage usage;
  final List<ApiBillingOrder> orders;
  final ApiBillingEntitlements entitlements;
  final String provider;
  final bool mockPayment;
  final bool realPaymentReady;
  final bool manualPayment;

  factory ApiBillingOverview.fromJson(Map<String, dynamic> json) {
    return ApiBillingOverview(
      plan: ApiBillingPlan.fromJson(_map(json['plan'])),
      subscription: ApiBillingSubscription.fromJson(_map(json['subscription'])),
      plans: _list(json['plans'], ApiBillingPlan.fromJson),
      usage: ApiBillingUsage.fromJson(_map(json['usage'])),
      orders: _list(json['orders'], ApiBillingOrder.fromJson),
      entitlements: ApiBillingEntitlements.fromJson(_map(json['entitlements'])),
      provider: _string(json['provider']),
      mockPayment: json['mockPayment'] == true,
      realPaymentReady: json['realPaymentReady'] == true,
      manualPayment: json['manualPayment'] == true,
    );
  }
}

class ApiBillingAccess {
  const ApiBillingAccess({
    required this.plan,
    required this.subscription,
    required this.entitlements,
  });

  final ApiBillingPlan plan;
  final ApiBillingSubscription subscription;
  final ApiBillingEntitlements entitlements;

  factory ApiBillingAccess.fromJson(Map<String, dynamic> json) {
    return ApiBillingAccess(
      plan: ApiBillingPlan.fromJson(_map(json['plan'])),
      subscription: ApiBillingSubscription.fromJson(_map(json['subscription'])),
      entitlements: ApiBillingEntitlements.fromJson(_map(json['entitlements'])),
    );
  }
}

class ApiBillingCheckout {
  const ApiBillingCheckout({
    required this.status,
    required this.order,
    this.checkoutUrl = '',
    this.instructions = '',
  });

  final String status;
  final ApiBillingOrder order;
  final String checkoutUrl;
  final String instructions;

  factory ApiBillingCheckout.fromJson(Map<String, dynamic> json) {
    return ApiBillingCheckout(
      status: _string(json['status']),
      order: ApiBillingOrder.fromJson(_map(json['order'])),
      checkoutUrl: _string(json['checkoutUrl']),
      instructions: _string(json['instructions']),
    );
  }
}

Map<String, dynamic> _map(dynamic value) =>
    value is Map<String, dynamic> ? value : const {};

String _string(dynamic value, {String fallback = ''}) =>
    value is String ? value : fallback;

String? _nullableString(dynamic value) =>
    value is String && value.isNotEmpty ? value : null;

int _int(dynamic value, {int fallback = 0}) =>
    value is num ? value.toInt() : fallback;

int? _nullableInt(dynamic value) => value is num ? value.toInt() : null;

ApiPartialDate? _date(dynamic value) {
  if (value is! Map<String, dynamic>) return null;
  final date = ApiPartialDate.fromJson(value);
  if (date.year == null && date.text.isEmpty) return null;
  return date;
}

List<ApiRelative> _relatives(dynamic value) =>
    _list(value, ApiRelative.fromJson);

List<String> _stringList(dynamic value) {
  if (value is! List) return const [];
  return value.whereType<String>().toList(growable: false);
}

List<T> _list<T>(dynamic value, T Function(Map<String, dynamic>) parse) {
  if (value is! List) return const [];
  return value
      .whereType<Map<String, dynamic>>()
      .map(parse)
      .toList(growable: false);
}
