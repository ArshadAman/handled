import { ImageResponse } from "next/og";

export const runtime = "edge";

export const alt = "Handled by Cenvora — Agency Operations & Client Portal";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#F8F9FB",
          padding: "64px 72px",
          fontFamily: "sans-serif",
          color: "#0B1120",
        }}
      >
        {/* Top brand lockup */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <svg
              width="52"
              height="52"
              viewBox="0 0 32 32"
              fill="none"
            >
              <path
                d="M6 2H24L18 8H8V24H18L24 30H6L2 26V6L6 2Z"
                fill="#4338CA"
              />
              <path
                d="M24 8L30 2V30L24 24V20H12V12H24V8Z"
                fill="#3730A3"
              />
            </svg>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: "8px" }}>
                <span
                  style={{
                    fontSize: "26px",
                    fontWeight: 700,
                    letterSpacing: "-0.03em",
                    color: "#0B1120",
                  }}
                >
                  Handled
                </span>
                <span
                  style={{
                    fontSize: "20px",
                    fontWeight: 500,
                    color: "#475569",
                  }}
                >
                  by Cenvora
                </span>
              </div>
              <span
                style={{
                  fontSize: "15px",
                  fontWeight: 500,
                  color: "#475569",
                }}
              >
                cenvora.co.in
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "8px 18px",
              borderRadius: "9999px",
              backgroundColor: "#EEF2FF",
              border: "1.5px solid #C7D2FE",
              color: "#4338CA",
              fontSize: "16px",
              fontWeight: 600,
            }}
          >
            Agency Operations &amp; Client Portal
          </div>
        </div>

        {/* Center headline & value prop */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            maxWidth: "960px",
          }}
        >
          <div
            style={{
              fontSize: "54px",
              fontWeight: 700,
              lineHeight: 1.12,
              letterSpacing: "-0.03em",
              color: "#0B1120",
            }}
          >
            Turn scattered client messages into approved deliverables and paid invoices.
          </div>
          <div
            style={{
              fontSize: "24px",
              lineHeight: 1.45,
              color: "#475569",
            }}
          >
            Built for 3–30 person agencies with INR &amp; global billing, scope triage, and consent-recorded AI meeting recaps.
          </div>
        </div>

        {/* Bottom architectural workflow pills */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "14px",
          }}
        >
          {[
            "Client Portal",
            "Deliverable Approvals",
            "Scope Triage",
            "AI Meeting Recaps",
            "INR & Global Invoicing",
          ].map((label) => (
            <div
              key={label}
              style={{
                display: "flex",
                alignItems: "center",
                padding: "10px 18px",
                borderRadius: "10px",
                backgroundColor: "#FFFFFF",
                border: "1.5px solid #E2E8F0",
                fontSize: "16px",
                fontWeight: 600,
                color: "#0B1120",
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
