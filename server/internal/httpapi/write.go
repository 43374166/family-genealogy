package httpapi

import (
	"errors"
	"net/http"
	"strings"

	"github.com/43374166/family-genealogy/server/internal/store"
	"github.com/go-chi/chi/v5"
	chimw "github.com/go-chi/chi/v5/middleware"
)

type createPersonPayload struct {
	Surname          string `json:"surname"`
	GivenName        string `json:"givenName"`
	CourtesyName     string `json:"courtesyName"`
	Alias            string `json:"alias"`
	Gender           string `json:"gender"`
	GenerationNo     int    `json:"generationNo"`
	GenerationName   string `json:"generationName"`
	BranchID         string `json:"branchId"`
	BirthOrder       *int   `json:"birthOrder"`
	BirthYear        *int   `json:"birthYear"`
	BirthMonth       *int   `json:"birthMonth"`
	BirthDay         *int   `json:"birthDay"`
	BirthCalendar    string `json:"birthCalendar"`
	BirthIsLeapMonth bool   `json:"birthIsLeapMonth"`
	DeathYear        *int   `json:"deathYear"`
	DeathMonth       *int   `json:"deathMonth"`
	DeathDay         *int   `json:"deathDay"`
	DeathCalendar    string `json:"deathCalendar"`
	DeathIsLeapMonth bool   `json:"deathIsLeapMonth"`
	LifeStatus       string `json:"lifeStatus"`
	Biography        string `json:"biography"`
}

type parentChildPayload struct {
	ParentID   string `json:"parentId"`
	ChildID    string `json:"childId"`
	ParentRole string `json:"parentRole"`
}

type spousePayload struct {
	PersonAID string `json:"personAId"`
	PersonBID string `json:"personBId"`
}

func (a *API) listBranches(w http.ResponseWriter, r *http.Request) {
	principal, ok := principalFrom(r.Context())
	if !ok {
		writeProblem(w, r, http.StatusUnauthorized, "UNAUTHORIZED", "not authenticated")
		return
	}
	branches, err := a.Store.ListBranches(r.Context(), principal.Family.ID)
	if err != nil {
		a.writeWriteError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": branches})
}

type branchPayload struct {
	Name      string `json:"name"`
	SortOrder int    `json:"sortOrder"`
}

func (a *API) createBranch(w http.ResponseWriter, r *http.Request) {
	principal, ok := principalFrom(r.Context())
	if !ok {
		writeProblem(w, r, http.StatusUnauthorized, "UNAUTHORIZED", "not authenticated")
		return
	}
	if !canWrite(principal.Membership.Role) {
		writeProblem(w, r, http.StatusForbidden, "WRITE_FORBIDDEN", "only an owner or admin can create a branch")
		return
	}
	var payload branchPayload
	if err := decodeJSON(w, r, &payload); err != nil {
		writeProblem(w, r, http.StatusBadRequest, "INVALID_JSON", err.Error())
		return
	}
	payload.Name = strings.TrimSpace(payload.Name)
	if payload.Name == "" || len([]rune(payload.Name)) > 80 || payload.SortOrder < 0 {
		writeProblem(w, r, http.StatusUnprocessableEntity, "INVALID_BRANCH", "branch name is invalid")
		return
	}
	branch, err := a.Store.CreateBranch(
		r.Context(), principal.Family.ID, principal.User.ID,
		payload.Name, payload.SortOrder, auditMeta(r),
	)
	if err != nil {
		a.writeWriteError(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, branch)
}

func (a *API) updateBranch(w http.ResponseWriter, r *http.Request) {
	principal, ok := principalFrom(r.Context())
	if !ok {
		writeProblem(w, r, http.StatusUnauthorized, "UNAUTHORIZED", "not authenticated")
		return
	}
	if !canWrite(principal.Membership.Role) {
		writeProblem(w, r, http.StatusForbidden, "WRITE_FORBIDDEN", "only an owner or admin can edit a branch")
		return
	}
	var payload branchPayload
	if err := decodeJSON(w, r, &payload); err != nil {
		writeProblem(w, r, http.StatusBadRequest, "INVALID_JSON", err.Error())
		return
	}
	payload.Name = strings.TrimSpace(payload.Name)
	if payload.Name == "" || len([]rune(payload.Name)) > 80 || payload.SortOrder < 0 {
		writeProblem(w, r, http.StatusUnprocessableEntity, "INVALID_BRANCH", "branch name is invalid")
		return
	}
	branch, err := a.Store.UpdateBranch(
		r.Context(), principal.Family.ID, principal.User.ID,
		strings.TrimSpace(chi.URLParam(r, "branchID")),
		payload.Name, payload.SortOrder, auditMeta(r),
	)
	if err != nil {
		a.writeWriteError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, branch)
}

func (a *API) deleteBranch(w http.ResponseWriter, r *http.Request) {
	principal, ok := principalFrom(r.Context())
	if !ok {
		writeProblem(w, r, http.StatusUnauthorized, "UNAUTHORIZED", "not authenticated")
		return
	}
	if !canWrite(principal.Membership.Role) {
		writeProblem(w, r, http.StatusForbidden, "WRITE_FORBIDDEN", "only an owner or admin can delete a branch")
		return
	}
	err := a.Store.DeleteBranch(
		r.Context(), principal.Family.ID, principal.User.ID,
		strings.TrimSpace(chi.URLParam(r, "branchID")), auditMeta(r),
	)
	if err != nil {
		if errors.Is(err, store.ErrConflict) {
			writeProblem(w, r, http.StatusConflict, "BRANCH_IN_USE", "branch still has persons")
			return
		}
		a.writeWriteError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (a *API) createPerson(w http.ResponseWriter, r *http.Request) {
	principal, ok := principalFrom(r.Context())
	if !ok {
		writeProblem(w, r, http.StatusUnauthorized, "UNAUTHORIZED", "not authenticated")
		return
	}
	if !canWrite(principal.Membership.Role) {
		writeProblem(w, r, http.StatusForbidden, "WRITE_FORBIDDEN", "only an owner or admin can write directly")
		return
	}
	var payload createPersonPayload
	if err := decodeJSON(w, r, &payload); err != nil {
		writeProblem(w, r, http.StatusBadRequest, "INVALID_JSON", err.Error())
		return
	}
	payload.Surname = strings.TrimSpace(payload.Surname)
	payload.GivenName = strings.TrimSpace(payload.GivenName)
	payload.CourtesyName = strings.TrimSpace(payload.CourtesyName)
	payload.Alias = strings.TrimSpace(payload.Alias)
	payload.BranchID = strings.TrimSpace(payload.BranchID)
	payload.Biography = strings.TrimSpace(payload.Biography)
	if err := validateNewPerson(payload); err != nil {
		writeProblem(w, r, http.StatusUnprocessableEntity, "INVALID_PERSON", err.Error())
		return
	}
	if !a.ensurePeopleCapacity(w, r, principal.Family.ID, 1) {
		return
	}
	if err := a.ensureBranchScope(
		r.Context(), principal, []string{payload.BranchID},
	); err != nil {
		a.writeWriteError(w, r, err)
		return
	}
	person, err := a.Store.CreatePerson(
		r.Context(), principal.Family.ID, principal.User.ID,
		store.NewPerson{
			Surname: payload.Surname, GivenName: payload.GivenName,
			CourtesyName: payload.CourtesyName, Alias: payload.Alias,
			Gender: payload.Gender, GenerationNo: payload.GenerationNo,
			GenerationName: payload.GenerationName,
			BranchID:       payload.BranchID, BirthOrder: payload.BirthOrder,
			BirthYear: payload.BirthYear, BirthMonth: payload.BirthMonth,
			BirthDay: payload.BirthDay, BirthCalendar: payload.BirthCalendar,
			BirthIsLeapMonth: payload.BirthIsLeapMonth,
			DeathYear:        payload.DeathYear, DeathMonth: payload.DeathMonth,
			DeathDay: payload.DeathDay, DeathCalendar: payload.DeathCalendar,
			DeathIsLeapMonth: payload.DeathIsLeapMonth,
			LifeStatus:       payload.LifeStatus, Biography: payload.Biography,
		},
		auditMeta(r),
	)
	if err != nil {
		a.writeWriteError(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, person)
}

func (a *API) archivePerson(w http.ResponseWriter, r *http.Request) {
	principal, ok := principalFrom(r.Context())
	if !ok {
		writeProblem(w, r, http.StatusUnauthorized, "UNAUTHORIZED", "not authenticated")
		return
	}
	if !canWrite(principal.Membership.Role) {
		writeProblem(w, r, http.StatusForbidden, "WRITE_FORBIDDEN", "only an owner or admin can delete a person")
		return
	}
	personID := strings.TrimSpace(chi.URLParam(r, "personID"))
	branchID, err := a.Store.PersonBranch(r.Context(), principal.Family.ID, personID)
	if err != nil {
		a.writeWriteError(w, r, err)
		return
	}
	if err := a.ensureBranchScope(r.Context(), principal, []string{branchID}); err != nil {
		a.writeWriteError(w, r, err)
		return
	}
	if err := a.Store.ArchivePerson(
		r.Context(), principal.Family.ID, personID, principal.User.ID, auditMeta(r),
	); err != nil {
		a.writeWriteError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"archived": true})
}

func (a *API) addParentChild(w http.ResponseWriter, r *http.Request) {
	principal, ok := principalFrom(r.Context())
	if !ok {
		writeProblem(w, r, http.StatusUnauthorized, "UNAUTHORIZED", "not authenticated")
		return
	}
	if !canWrite(principal.Membership.Role) {
		writeProblem(w, r, http.StatusForbidden, "WRITE_FORBIDDEN", "only an owner or admin can write directly")
		return
	}
	var payload parentChildPayload
	if err := decodeJSON(w, r, &payload); err != nil {
		writeProblem(w, r, http.StatusBadRequest, "INVALID_JSON", err.Error())
		return
	}
	payload.ParentID = strings.TrimSpace(payload.ParentID)
	payload.ChildID = strings.TrimSpace(payload.ChildID)
	payload.ParentRole = strings.TrimSpace(payload.ParentRole)
	if payload.ParentID == "" || payload.ChildID == "" {
		writeProblem(w, r, http.StatusUnprocessableEntity, "INVALID_RELATIONSHIP", "parentId and childId are required")
		return
	}
	if payload.ParentRole != "father" && payload.ParentRole != "mother" {
		writeProblem(w, r, http.StatusUnprocessableEntity, "INVALID_RELATIONSHIP", "parentRole must be father or mother")
		return
	}
	childBranch, err := a.Store.PersonBranch(
		r.Context(), principal.Family.ID, payload.ChildID,
	)
	if err != nil {
		a.writeWriteError(w, r, err)
		return
	}
	if err := a.ensureBranchScope(
		r.Context(), principal, []string{childBranch},
	); err != nil {
		a.writeWriteError(w, r, err)
		return
	}
	edge, err := a.Store.AddParentChild(
		r.Context(), principal.Family.ID, principal.User.ID,
		store.ParentChildInput{
			ParentID: payload.ParentID, ChildID: payload.ChildID,
			ParentRole: payload.ParentRole,
		},
		auditMeta(r),
	)
	if err != nil {
		a.writeWriteError(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, edge)
}

func (a *API) addSpouse(w http.ResponseWriter, r *http.Request) {
	principal, ok := principalFrom(r.Context())
	if !ok {
		writeProblem(w, r, http.StatusUnauthorized, "UNAUTHORIZED", "not authenticated")
		return
	}
	if !canWrite(principal.Membership.Role) {
		writeProblem(w, r, http.StatusForbidden, "WRITE_FORBIDDEN", "only an owner or admin can write directly")
		return
	}
	var payload spousePayload
	if err := decodeJSON(w, r, &payload); err != nil {
		writeProblem(w, r, http.StatusBadRequest, "INVALID_JSON", err.Error())
		return
	}
	payload.PersonAID = strings.TrimSpace(payload.PersonAID)
	payload.PersonBID = strings.TrimSpace(payload.PersonBID)
	if payload.PersonAID == "" || payload.PersonBID == "" {
		writeProblem(w, r, http.StatusUnprocessableEntity, "INVALID_RELATIONSHIP", "personAId and personBId are required")
		return
	}
	branches := make([]string, 0, 2)
	for _, personID := range []string{payload.PersonAID, payload.PersonBID} {
		branchID, err := a.Store.PersonBranch(
			r.Context(), principal.Family.ID, personID,
		)
		if err != nil {
			a.writeWriteError(w, r, err)
			return
		}
		branches = append(branches, branchID)
	}
	if err := a.ensureBranchScope(r.Context(), principal, branches); err != nil {
		a.writeWriteError(w, r, err)
		return
	}
	edge, err := a.Store.AddSpouse(
		r.Context(), principal.Family.ID, principal.User.ID,
		store.SpouseInput{PersonAID: payload.PersonAID, PersonBID: payload.PersonBID},
		auditMeta(r),
	)
	if err != nil {
		a.writeWriteError(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, edge)
}

func canWrite(role string) bool {
	return role == "owner" || role == "admin"
}

func validateNewPerson(payload createPersonPayload) error {
	if len([]rune(payload.Surname)) < 1 || len([]rune(payload.Surname)) > 20 {
		return errors.New("姓氏长度需为 1 到 20 个字")
	}
	if len([]rune(payload.GivenName)) < 1 || len([]rune(payload.GivenName)) > 60 {
		return errors.New("名字长度需为 1 到 60 个字")
	}
	if len([]rune(payload.CourtesyName)) > 60 || len([]rune(payload.Alias)) > 120 {
		return errors.New("字号或别名过长")
	}
	switch payload.Gender {
	case "male", "female", "other", "unknown":
	default:
		return errors.New("性别不正确")
	}
	if payload.GenerationNo < 1 || payload.GenerationNo > 99 {
		return errors.New("世代编号必须在 1 到 99 之间")
	}
	if len([]rune(payload.GenerationName)) > 20 {
		return errors.New("字辈名称过长")
	}
	if payload.BranchID == "" {
		return errors.New("请选择所属家支")
	}
	if payload.BirthOrder != nil && *payload.BirthOrder < 1 {
		return errors.New("出生顺序必须大于 0")
	}
	if payload.BirthYear != nil && (*payload.BirthYear < 1 || *payload.BirthYear > 9999) {
		return errors.New("出生年份必须在 1 到 9999 之间")
	}
	if payload.BirthMonth != nil && (*payload.BirthMonth < 1 || *payload.BirthMonth > 12) {
		return errors.New("出生月份必须在 1 到 12 之间")
	}
	if payload.BirthDay != nil && (*payload.BirthDay < 1 || *payload.BirthDay > 31) {
		return errors.New("出生日期必须在 1 到 31 之间")
	}
	if payload.BirthMonth != nil && payload.BirthYear == nil {
		return errors.New("填写出生月份前请先填写出生年份")
	}
	if payload.BirthDay != nil && payload.BirthMonth == nil {
		return errors.New("填写出生日期前请先填写出生月份")
	}
	if payload.BirthCalendar != "" && payload.BirthCalendar != "gregorian" && payload.BirthCalendar != "lunar" {
		return errors.New("出生日期类型必须是公历或农历")
	}
	if payload.BirthIsLeapMonth && payload.BirthCalendar != "lunar" {
		return errors.New("只有农历生日才能设置闰月")
	}
	if payload.LifeStatus != "" && payload.LifeStatus != "living" && payload.LifeStatus != "deceased" && payload.LifeStatus != "unknown" {
		return errors.New("生卒状态不正确")
	}
	if payload.DeathYear != nil && (*payload.DeathYear < 1 || *payload.DeathYear > 9999) {
		return errors.New("逝世年份必须在 1 到 9999 之间")
	}
	if payload.DeathMonth != nil && (*payload.DeathMonth < 1 || *payload.DeathMonth > 12) {
		return errors.New("逝世月份必须在 1 到 12 之间")
	}
	if payload.DeathDay != nil && (*payload.DeathDay < 1 || *payload.DeathDay > 31) {
		return errors.New("逝世日期必须在 1 到 31 之间")
	}
	if payload.DeathMonth != nil && payload.DeathYear == nil {
		return errors.New("填写逝世月份前请先填写逝世年份")
	}
	if payload.DeathDay != nil && payload.DeathMonth == nil {
		return errors.New("填写逝世日期前请先填写逝世月份")
	}
	if payload.DeathCalendar != "" && payload.DeathCalendar != "gregorian" && payload.DeathCalendar != "lunar" {
		return errors.New("逝世日期类型必须是公历或农历")
	}
	if payload.DeathIsLeapMonth && payload.DeathCalendar != "lunar" {
		return errors.New("只有农历祭日才能设置闰月")
	}
	if len([]rune(payload.Biography)) > 20000 {
		return errors.New("生平内容不能超过 20000 个字")
	}
	return nil
}

func auditMeta(r *http.Request) store.AuditMeta {
	return store.AuditMeta{
		IP:        clientIP(r),
		UserAgent: truncate(r.UserAgent(), 512),
		TraceID:   truncate(chimw.GetReqID(r.Context()), 128),
	}
}

func (a *API) writeWriteError(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, store.ErrNotFound):
		writeProblem(w, r, http.StatusNotFound, "PERSON_OR_BRANCH_NOT_FOUND", "person or branch not found")
	case errors.Is(err, store.ErrConflict):
		writeProblem(w, r, http.StatusConflict, "RELATIONSHIP_CONFLICT", "relationship already exists or role is taken")
	case errors.Is(err, store.ErrCycle):
		writeProblem(w, r, http.StatusUnprocessableEntity, "RELATIONSHIP_CYCLE", "relationship would create a cycle")
	case errors.Is(err, store.ErrInvalidRelationship):
		writeProblem(w, r, http.StatusUnprocessableEntity, "INVALID_RELATIONSHIP", "relationship is not valid for this family")
	case errors.Is(err, store.ErrForbidden):
		writeProblem(w, r, http.StatusForbidden, "BRANCH_SCOPE_FORBIDDEN", "this branch is outside your admin scope")
	case errors.Is(err, store.ErrVersionConflict):
		writeProblem(w, r, http.StatusConflict, "VERSION_CONFLICT", "this person has changed; reload and try again")
	default:
		logError(a.Logger, r, "write operation failed", err)
		writeProblem(w, r, http.StatusInternalServerError, "INTERNAL_ERROR", "internal server error")
	}
}
