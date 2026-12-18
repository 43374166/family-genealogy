package httpapi

import (
	"log/slog"
	"net/http"
	"time"

	"github.com/43374166/family-genealogy/server/internal/billing"
	"github.com/43374166/family-genealogy/server/internal/buildinfo"
	"github.com/43374166/family-genealogy/server/internal/geoip"
	"github.com/43374166/family-genealogy/server/internal/monitoring"
	"github.com/43374166/family-genealogy/server/internal/obsstore"
	smssvc "github.com/43374166/family-genealogy/server/internal/sms"
	"github.com/43374166/family-genealogy/server/internal/store"
	"github.com/go-chi/chi/v5"
	chimw "github.com/go-chi/chi/v5/middleware"
)

type Dependencies struct {
	DB          Pinger
	Store       *store.Store
	Logger      *slog.Logger
	SMS         smssvc.Sender
	OTP         store.OTPPolicy
	Photos      *obsstore.Store
	Billing     billing.Settings
	DBStats     DBStatsProvider
	Environment string
}

func NewRouter(deps Dependencies) http.Handler {
	logger := deps.Logger
	if logger == nil {
		logger = slog.Default()
	}
	startedAt := time.Now().UTC()
	recorder := monitoring.NewRecorder()

	router := chi.NewRouter()
	router.Use(chimw.RequestID)
	router.Use(requestLogger(logger, recorder))
	router.Use(recoverer(logger))
	router.Use(securityHeaders)

	health := healthHandler{db: deps.DB, logger: logger}
	router.Get("/healthz", health.live)
	router.Get("/readyz", health.ready)

	smsSender := deps.SMS
	if smsSender == nil {
		smsSender = smssvc.Disabled{}
	}
	otpPolicy := deps.OTP
	if otpPolicy.Pepper == "" {
		otpPolicy = store.OTPPolicy{
			Cooldown: 60 * time.Second, MaxPerHour: 5,
			TTL: 5 * time.Minute, MaxAttempts: 5,
			Pepper: "development-only-otp-pepper",
		}
	}
	api := &API{
		Store: deps.Store, Logger: logger,
		SMS: smsSender, OTP: otpPolicy, Photos: deps.Photos,
		Geo: geoip.New(), Billing: deps.Billing,
		DB: deps.DB, DBStats: deps.DBStats, Monitor: recorder,
		StartedAt: startedAt, Environment: deps.Environment,
	}
	router.Route("/api/v1", func(r chi.Router) {
		r.Get("/meta", func(w http.ResponseWriter, _ *http.Request) {
			writeJSON(w, http.StatusOK, buildinfo.Current())
		})

		if deps.Store == nil {
			return
		}

		r.Post("/auth/login", api.login)
		r.Post("/auth/register", api.register)
		r.Post("/auth/sms/send", api.sendLoginCode)
		r.Post("/auth/sms/login", api.loginWithPhone)
		r.Post("/auth/reset-password", api.resetPassword)
		r.Post("/auth/qr", api.createQRLogin)
		r.Get("/auth/qr/{qrID}", api.getQRLogin)
		r.Post("/auth/qr/{qrID}/cancel", api.cancelQRLogin)
		r.Post("/billing/webhook", api.billingWebhook)
		r.Group(func(r chi.Router) {
			r.Use(api.authenticate)
			r.Post("/auth/logout", api.logout)
			r.Post("/auth/qr/{qrID}/scan", api.scanQRLogin)
			r.Post("/auth/qr/{qrID}/confirm", api.confirmQRLogin)
			r.Post("/auth/phone/send", api.sendBindCode)
			r.Post("/auth/phone/bind", api.bindPhone)
			r.Post("/auth/switch-family", api.switchFamily)
			r.Get("/families", api.listFamilies)
			r.Post("/families", api.createFamily)
			r.Post("/families/join", api.joinFamily)
			r.Get("/billing", api.getBilling)
			r.Post("/billing/checkout", api.createBillingCheckout)
			r.Group(func(r chi.Router) {
				r.Use(api.requireBillingAdmin)
				r.Get("/billing/admin/overview", api.getBillingAdminOverview)
				r.Get("/billing/admin/families", api.listBillingAdminFamilies)
				r.Get("/billing/admin/orders", api.listBillingAdminOrders)
				r.Get("/billing/admin/dashboard", api.getAdminDashboard)
				r.Get("/billing/admin/system", api.getAdminSystem)
				r.Get("/billing/admin/users", api.listAdminUsers)
				r.Patch("/billing/admin/users/{userID}/status", api.updateAdminUserStatus)
				r.Post(
					"/billing/admin/users/{userID}/revoke-sessions",
					api.revokeAdminUserSessions,
				)
				r.Get("/billing/admin/audit", api.listAdminAuditEvents)
				r.Get("/billing/admin/pending", api.listAdminPendingItems)
				r.Patch(
					"/billing/admin/families/{familyID}/subscription",
					api.adjustBillingAdminSubscription,
				)
				r.Post(
					"/billing/admin/orders/{orderID}/approve",
					api.approveBillingAdminOrder,
				)
				r.Post(
					"/billing/admin/orders/{orderID}/refund",
					api.refundBillingAdminOrder,
				)
			})
			r.Get("/merge-requests", api.listFamilyMergeRequests)
			r.Get("/merge-requests/{requestID}", api.getFamilyMergeDetail)
			r.Post("/merge-requests/{requestID}/approve", api.approveFamilyMerge)
			r.Post("/merge-requests/{requestID}/reject", api.rejectFamilyMerge)
			r.Post("/import-packages", api.createImportPackage)
			r.Post("/import-packages/preview", api.previewImportPackage)
			r.Post("/import-packages/import", api.importPackage)
			r.Get("/activity", api.listActivity)
			r.Get("/anniversaries", api.listAnniversaries)
			r.Get("/generation-names", api.listGenerationNames)
			r.Put("/generation-names", api.replaceGenerationNames)
			r.Get("/notifications", api.listNotifications)
			r.Get("/notifications/unread-count", api.unreadNotificationCount)
			r.Post("/notifications/read", api.readNotifications)
			r.Get("/stories", api.listStories)
			r.Post("/stories", api.createStory)
			r.Get("/stories/{storyID}", api.getStory)
			r.Patch("/stories/{storyID}", api.updateStory)
			r.Delete("/stories/{storyID}", api.deleteStory)
			r.Post("/persons/{personID}/avatar", api.uploadPersonAvatar)
			r.Get("/persons/{personID}/avatar", api.personAvatar)
			r.Delete("/persons/{personID}/avatar", api.deletePersonAvatar)
			r.Get("/photos", api.listPhotos)
			r.Post("/photos", api.uploadPhoto)
			r.Get("/photos/{photoID}/content", api.photoContent)
			r.Patch("/photos/{photoID}", api.updatePhoto)
			r.Delete("/photos/{photoID}", api.deletePhoto)
			r.Get("/invites", api.listInvites)
			r.Post("/invites", api.createInvite)
			r.Get("/accounts", api.listFamilyAccounts)
			r.Patch("/accounts/{userID}", api.updateAccountRole)
			r.Get("/branch-admins", api.listBranchAdmins)
			r.Post("/branch-admins", api.grantBranchAdmin)
			r.Delete("/branch-admins/{grantID}", api.revokeBranchAdmin)
			r.Post("/bind-requests", api.createBindingRequest)
			r.Get("/bind-requests", api.listBindingRequests)
			r.Post("/bind-requests/{requestID}/approve", api.approveBindingRequest)
			r.Post("/bind-requests/{requestID}/reject", api.rejectBindingRequest)
			r.Get("/me", api.me)
			r.Delete("/me", api.deleteAccount)
			r.Post("/me/password", api.changePassword)
			r.Post("/families/{familyID}/transfer-owner", api.transferFamilyOwner)
			r.Get("/families/{familyID}/export", api.exportFamily)
			r.Post("/families/{familyID}/archive", api.archiveFamily)
			r.Post("/auth/accept-terms", api.acceptTerms)
			r.Post("/auth/recovery-code", api.createRecoveryCode)
			r.Get("/family", api.getFamily)
			r.Patch("/family", api.updateFamily)
			r.Get("/tree", api.getTree)
			r.Get("/branches", api.listBranches)
			r.Post("/branches", api.createBranch)
			r.Patch("/branches/{branchID}", api.updateBranch)
			r.Delete("/branches/{branchID}", api.deleteBranch)
			r.Get("/persons", api.listPersons)
			r.Post("/persons", api.createPerson)
			r.Get("/persons/{personID}", api.getPerson)
			r.Patch("/persons/{personID}", api.updatePerson)
			r.Delete("/persons/{personID}", api.archivePerson)
			r.Post("/relationships/parent-child", api.addParentChild)
			r.Delete("/relationships/parent-child/{edgeID}", api.deleteParentChild)
			r.Post("/relationships/spouse", api.addSpouse)
			r.Delete("/relationships/spouse/{edgeID}", api.deleteSpouse)
			r.Post("/edit-requests", api.createEditRequest)
			r.Post("/edit-requests/profile", api.createProfileRequest)
			r.Post("/edit-requests/relationship-end", api.createRelationshipEndRequest)
			r.Post("/edit-requests/write", api.createWriteRequest)
			r.Get("/edit-requests", api.listEditRequests)
			r.Get("/edit-requests/{requestID}", api.getEditRequest)
			r.Post("/edit-requests/{requestID}/approve", api.approveEditRequest)
			r.Post("/edit-requests/{requestID}/reject", api.rejectEditRequest)
		})
	})

	router.NotFound(func(w http.ResponseWriter, r *http.Request) {
		writeProblem(w, r, http.StatusNotFound, "NOT_FOUND", "resource not found")
	})
	router.MethodNotAllowed(func(w http.ResponseWriter, r *http.Request) {
		writeProblem(w, r, http.StatusMethodNotAllowed, "METHOD_NOT_ALLOWED", "method not allowed")
	})

	return router
}
