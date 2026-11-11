import {ImageResponse} from "next/og";

export const size = {width: 180, height: 180};
export const contentType = "image/png";

/**
 * The iOS home-screen icon.
 *
 * Drawn with boxes rather than text so it needs no font, and so it is the
 * same mark as icon.svg rather than a near miss. iOS applies its own
 * rounding, so the artwork fills the square edge to edge and the tile's own
 * corner radius is left off.
 */
export default function AppleIcon() {
  const line = "#fbfaf8";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 14,
          backgroundImage: "linear-gradient(180deg, #c25535 0%, #a23a23 100%)",
        }}
      >
        {/* Two uneven lines, then the solid bar they resolve into. */}
        <div style={{width: 92, height: 15, borderRadius: 8, background: line}} />
        <div style={{width: 60, height: 15, borderRadius: 8, background: line}} />
        <div
          style={{
            width: 92,
            height: 25,
            borderRadius: 13,
            background: line,
            marginTop: 6,
          }}
        />
      </div>
    ),
    size,
  );
}
