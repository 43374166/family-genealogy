package httpapi

import "testing"

func TestNormalizeBillingEventType(t *testing.T) {
	tests := map[string]string{
		"paid":              "paid",
		"payment.succeeded": "paid",
		"payment.failed":    "failed",
		"payment.cancelled": "cancelled",
		"refund.succeeded":  "refunded",
		"unknown.event":     "",
	}
	for input, expected := range tests {
		if actual := normalizeBillingEventType(input); actual != expected {
			t.Fatalf("normalize %q = %q, want %q", input, actual, expected)
		}
	}
}

func TestSecureTokenEqual(t *testing.T) {
	if !secureTokenEqual("operations-token", "operations-token") {
		t.Fatal("matching billing admin tokens should be accepted")
	}
	for _, pair := range [][2]string{
		{"", ""},
		{"wrong", "operations-token"},
		{"operations-token", ""},
		{"Operations-token", "operations-token"},
	} {
		if secureTokenEqual(pair[0], pair[1]) {
			t.Fatalf("unexpected token match: %q %q", pair[0], pair[1])
		}
	}
}
