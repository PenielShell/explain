import {ImageResponse} from "next/og";

export const size = {width: 180, height: 180};
export const contentType = "image/png";

/**
 * The iOS home-screen icon.
 *
 * Drawn with boxes rather than text so it needs no font, and so it is the same
 * mark as icon.svg rather than a near miss. iOS applies its own rounding, so
 * the artwork fills the square edge to edge.
 */
export default function AppleIcon() {
  const ink = "#2a1f16";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#35291f",
        }}
      >
        <div
          style={{
            width: 132,
            height: 150,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            background: "#f6efdd",
            // The turned corner, as a clipped square.
            clipPath: "polygon(0 0, 74% 0, 100% 18%, 100% 100%, 0 100%)",
            position: "relative",
          }}
        >
          <div style={{display: "flex", flexDirection: "column", gap: 9}}>
            {/* E: three arms hung off a stem. */}
            <div style={{display: "flex"}}>
              <div style={{width: 13, height: 13, background: ink}} />
              <div style={{width: 29, height: 13, background: ink}} />
            </div>
            <div style={{display: "flex"}}>
              <div style={{width: 13, height: 12, background: ink}} />
              <div style={{width: 21, height: 12, background: ink}} />
            </div>
            <div style={{display: "flex"}}>
              <div style={{width: 13, height: 13, background: ink}} />
              <div style={{width: 29, height: 13, background: ink}} />
            </div>
          </div>
          <div
            style={{
              width: 42,
              height: 8,
              background: "#8f2f22",
              marginTop: 14,
            }}
          />
        </div>
      </div>
    ),
    size,
  );
}
