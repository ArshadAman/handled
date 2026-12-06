import * as React from "react";

export interface IllustrationProps {
  className?: string;
}

/**
 * Architectural 3-stage workflow diagram:
 * Client Request -> Deliverable Approval -> Paid Invoice
 */
export function HeroWorkflowIllustration({ className = "" }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 640 240"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Client request to deliverable approval and paid invoice workflow"
    >
      {/* Subtle architectural frame & corner registration marks */}
      <rect
        x="8"
        y="8"
        width="624"
        height="224"
        rx="16"
        fill="var(--bg-subtle)"
        fillOpacity="0.55"
        stroke="var(--border-subtle)"
        strokeWidth="1.5"
      />
      <path
        d="M24 24H32M24 24V32M616 24H608M616 24V32M24 216H32M24 216V208M616 216H608M616 216V208"
        stroke="var(--ink-soft)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Stage 1: Client Request */}
      <g>
        <rect
          x="36"
          y="54"
          width="156"
          height="132"
          rx="12"
          fill="var(--bg-surface)"
          stroke="var(--border-strong)"
          strokeWidth="1.5"
        />
        <rect
          x="50"
          y="70"
          width="68"
          height="20"
          rx="6"
          fill="var(--brand-subtle)"
          stroke="var(--brand-border)"
          strokeWidth="1.5"
        />
        <circle cx="62" cy="80" r="3" fill="var(--brand-primary)" />
        <path
          d="M72 80H106"
          stroke="var(--brand-primary)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M50 110H174M50 126H152M50 142H134"
          stroke="var(--text-ink)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M50 164H116"
          stroke="var(--ink-soft)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </g>

      {/* Connector 1 -> 2 with Scope Triage diamond */}
      <g>
        <path
          d="M192 120H242"
          stroke="var(--brand-primary)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />
        <rect
          x="209"
          y="109"
          width="16"
          height="16"
          rx="3"
          transform="rotate(45 217 117)"
          fill="var(--brand-subtle)"
          stroke="var(--brand-primary)"
          strokeWidth="1.5"
        />
        <path
          d="M236 114L243 120L236 126"
          stroke="var(--brand-primary)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Stage 2: Deliverable Approval */}
      <g>
        <rect
          x="244"
          y="42"
          width="164"
          height="156"
          rx="12"
          fill="var(--bg-surface)"
          stroke="var(--brand-primary)"
          strokeWidth="1.5"
        />
        {/* Wireframe preview box */}
        <rect
          x="260"
          y="58"
          width="132"
          height="72"
          rx="8"
          fill="var(--bg-subtle)"
          stroke="var(--border-subtle)"
          strokeWidth="1.5"
        />
        <path
          d="M274 78H332M274 92H374M274 106H354"
          stroke="var(--ink-soft)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Version pill */}
        <rect
          x="260"
          y="146"
          width="40"
          height="22"
          rx="11"
          fill="var(--brand-subtle)"
          stroke="var(--brand-border)"
          strokeWidth="1.5"
        />
        <path
          d="M273 157H287"
          stroke="var(--brand-primary)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        {/* Approval badge */}
        <circle
          cx="374"
          cy="157"
          r="14"
          fill="var(--semantic-emerald-bg)"
          stroke="var(--semantic-emerald-solid)"
          strokeWidth="1.5"
        />
        <path
          d="M368 157L372.5 161.5L380.5 153"
          stroke="var(--semantic-emerald-solid)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Connector 2 -> 3 */}
      <g>
        <path
          d="M408 120H454"
          stroke="var(--semantic-emerald-solid)"
          strokeWidth="1.5"
        />
        <path
          d="M448 114L455 120L448 126"
          stroke="var(--semantic-emerald-solid)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Stage 3: Paid Invoice */}
      <g>
        <rect
          x="456"
          y="54"
          width="148"
          height="132"
          rx="12"
          fill="var(--bg-surface)"
          stroke="var(--border-strong)"
          strokeWidth="1.5"
        />
        <path
          d="M474 78H522"
          stroke="var(--text-ink)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M474 96H586M474 112H568M474 128H552"
          stroke="var(--ink-soft)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M474 146H586"
          stroke="var(--border-subtle)"
          strokeWidth="1.5"
        />
        {/* Paid stamp */}
        <rect
          x="474"
          y="156"
          width="64"
          height="20"
          rx="10"
          fill="var(--semantic-emerald-bg)"
          stroke="var(--semantic-emerald-solid)"
          strokeWidth="1.5"
        />
        <path
          d="M484 166L487.5 169.5L494 163"
          stroke="var(--semantic-emerald-solid)"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M500 166H526"
          stroke="var(--semantic-emerald-text)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

/**
 * Clean client portal frame illustration.
 */
export function ClientPortalIllustration({ className = "" }: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 420 260"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Clean client portal interface frame"
    >
      {/* Outer portal window */}
      <rect
        x="12"
        y="12"
        width="396"
        height="236"
        rx="14"
        fill="var(--bg-surface)"
        stroke="var(--border-strong)"
        strokeWidth="1.5"
      />
      {/* Top chrome */}
      <path
        d="M12 48H408"
        stroke="var(--border-subtle)"
        strokeWidth="1.5"
      />
      <circle cx="32" cy="30" r="4" fill="var(--ink-soft)" />
      <circle cx="46" cy="30" r="4" fill="var(--ink-soft)" />
      <circle cx="60" cy="30" r="4" fill="var(--ink-soft)" />
      <rect
        x="130"
        y="22"
        width="160"
        height="16"
        rx="8"
        fill="var(--bg-subtle)"
        stroke="var(--border-subtle)"
        strokeWidth="1.5"
      />

      {/* Left portal rail */}
      <rect
        x="24"
        y="62"
        width="76"
        height="170"
        rx="10"
        fill="var(--bg-subtle)"
        stroke="var(--border-subtle)"
        strokeWidth="1.5"
      />
      <rect
        x="34"
        y="76"
        width="56"
        height="22"
        rx="6"
        fill="var(--brand-subtle)"
        stroke="var(--brand-primary)"
        strokeWidth="1.5"
      />
      <path
        d="M36 116H82M36 136H74M36 156H78"
        stroke="var(--ink-soft)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Main portal deliverable cards */}
      <rect
        x="114"
        y="62"
        width="278"
        height="76"
        rx="10"
        fill="var(--bg-surface)"
        stroke="var(--brand-border)"
        strokeWidth="1.5"
      />
      <path
        d="M130 84H240M130 102H210"
        stroke="var(--text-ink)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <rect
        x="312"
        y="84"
        width="64"
        height="26"
        rx="7"
        fill="var(--brand-primary)"
      />
      <path
        d="M328 97H360"
        stroke="var(--text-on-brand)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Second portal row */}
      <rect
        x="114"
        y="152"
        width="278"
        height="80"
        rx="10"
        fill="var(--bg-surface)"
        stroke="var(--border-subtle)"
        strokeWidth="1.5"
      />
      <path
        d="M130 176H252M130 194H224"
        stroke="var(--ink-soft)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle
        cx="358"
        cy="192"
        r="14"
        fill="var(--semantic-emerald-bg)"
        stroke="var(--semantic-emerald-solid)"
        strokeWidth="1.5"
      />
      <path
        d="M352 192L356.5 196.5L364.5 188"
        stroke="var(--semantic-emerald-solid)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Consent-gated audio wave -> structured summary & action items.
 */
export function MeetingIntelligenceIllustration({
  className = "",
}: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 480 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Consent-gated meeting audio wave transforming into summary and action items"
    >
      {/* Left card: Consent-gated audio */}
      <rect
        x="12"
        y="24"
        width="184"
        height="172"
        rx="12"
        fill="var(--bg-surface)"
        stroke="var(--border-strong)"
        strokeWidth="1.5"
      />
      {/* Consent shield pill */}
      <rect
        x="28"
        y="40"
        width="92"
        height="24"
        rx="12"
        fill="var(--brand-subtle)"
        stroke="var(--brand-border)"
        strokeWidth="1.5"
      />
      <path
        d="M42 47L48 49.5V54C48 57.2 45.4 59.8 42 60.5C38.6 59.8 36 57.2 36 54V49.5L42 47Z"
        stroke="var(--brand-primary)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path
        d="M56 53H104"
        stroke="var(--brand-primary)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Geometric audio waveform */}
      <g strokeLinecap="round" strokeWidth="2">
        <path d="M36 120V108" stroke="var(--ink-soft)" />
        <path d="M48 128V100" stroke="var(--brand-primary)" />
        <path d="M60 138V90" stroke="var(--brand-primary)" />
        <path d="M72 126V102" stroke="var(--ink-soft)" />
        <path d="M84 144V84" stroke="var(--brand-primary)" />
        <path d="M96 134V94" stroke="var(--brand-primary)" />
        <path d="M108 124V104" stroke="var(--ink-soft)" />
        <path d="M120 138V90" stroke="var(--brand-primary)" />
        <path d="M132 130V98" stroke="var(--brand-primary)" />
        <path d="M144 122V106" stroke="var(--ink-soft)" />
        <path d="M156 128V100" stroke="var(--brand-primary)" />
        <path d="M168 118V110" stroke="var(--ink-soft)" />
      </g>
      <path
        d="M28 168H180"
        stroke="var(--border-subtle)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Center synthesis connector */}
      <path
        d="M196 110H262"
        stroke="var(--brand-primary)"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />
      <circle
        cx="229"
        cy="110"
        r="14"
        fill="var(--brand-soft)"
        stroke="var(--brand-primary)"
        strokeWidth="1.5"
      />
      <path
        d="M229 102V118M221 110H237"
        stroke="var(--brand-primary)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M256 104L263 110L256 116"
        stroke="var(--brand-primary)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Right card: Summary & Action Items */}
      <rect
        x="264"
        y="24"
        width="204"
        height="172"
        rx="12"
        fill="var(--bg-surface)"
        stroke="var(--border-strong)"
        strokeWidth="1.5"
      />
      <path
        d="M284 48H364"
        stroke="var(--text-ink)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M284 64H446"
        stroke="var(--ink-soft)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Action item 1 */}
      <rect
        x="284"
        y="86"
        width="16"
        height="16"
        rx="4"
        fill="var(--semantic-emerald-bg)"
        stroke="var(--semantic-emerald-solid)"
        strokeWidth="1.5"
      />
      <path
        d="M288 94L291 97L296 91"
        stroke="var(--semantic-emerald-solid)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M312 94H436"
        stroke="var(--text-ink)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Action item 2 */}
      <rect
        x="284"
        y="118"
        width="16"
        height="16"
        rx="4"
        fill="var(--brand-subtle)"
        stroke="var(--brand-primary)"
        strokeWidth="1.5"
      />
      <path
        d="M312 126H420"
        stroke="var(--text-ink)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Action item 3 */}
      <rect
        x="284"
        y="150"
        width="16"
        height="16"
        rx="4"
        fill="var(--bg-subtle)"
        stroke="var(--border-strong)"
        strokeWidth="1.5"
      />
      <path
        d="M312 158H402"
        stroke="var(--ink-soft)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Calm geometric empty state illustration.
 */
export function EmptyWorkspaceIllustration({
  className = "",
}: IllustrationProps) {
  return (
    <svg
      viewBox="0 0 180 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle
        cx="90"
        cy="70"
        r="54"
        fill="var(--bg-subtle)"
        stroke="var(--border-subtle)"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />
      {/* Background offset card */}
      <rect
        x="42"
        y="36"
        width="96"
        height="64"
        rx="10"
        transform="rotate(-4 90 68)"
        fill="var(--bg-surface)"
        stroke="var(--ink-soft)"
        strokeWidth="1.5"
      />
      {/* Foreground architectural card */}
      <rect
        x="44"
        y="40"
        width="92"
        height="62"
        rx="10"
        fill="var(--bg-surface)"
        stroke="var(--border-strong)"
        strokeWidth="1.5"
      />
      <path
        d="M58 58H102M58 72H120M58 84H92"
        stroke="var(--ink-soft)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Calm indigo focal node */}
      <circle
        cx="126"
        cy="42"
        r="13"
        fill="var(--brand-subtle)"
        stroke="var(--brand-primary)"
        strokeWidth="1.5"
      />
      <path
        d="M126 37V47M121 42H131"
        stroke="var(--brand-primary)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
