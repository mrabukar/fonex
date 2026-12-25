import { Logo } from "./logo";
import { Orbit } from "./orbit";

/** The two-panel page behind every sign-in. */
export function AuthFrame({
  background,
  picture,
  orbitWidth,
  children,
}: {
  background: string;
  picture: React.ReactNode;
  orbitWidth: string;
  children: React.ReactNode;
}) {
  return (
    <div className="auth" style={{ minHeight: "100dvh" }}>
      <div
        style={{
          background,
          color: "#fff",
          position: "relative",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div style={{ position: "absolute", left: "clamp(20px, 4vw, 48px)", top: 32, zIndex: 2 }}>
          <Logo accent="#F5A623" />
        </div>
        <Orbit style={{ position: "absolute", width: orbitWidth }} />
        {picture}
      </div>
      <main
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "40px 20px",
        }}
      >
        {children}
      </main>
    </div>
  );
}
