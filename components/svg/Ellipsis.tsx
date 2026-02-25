import Svg, { Path, Rect } from "react-native-svg";
export default function EllipsisSVG() {
  return (
    <Svg width="24" height="24" viewBox="0 0 24 24" fill="none">
      <Rect width="24" height="24" rx="12" fill="#D9D9DB" />
      {/* Center dot */}
      <Path
        d="M12 13.2C12.663 13.2 13.2 12.663 13.2 12C13.2 11.337 12.663 10.8 12 10.8C11.337 10.8 10.8 11.337 10.8 12C10.8 12.663 11.337 13.2 12 13.2Z"
        stroke="#525252"
        fill="#525252"
        strokeWidth={1}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Right dot */}
      <Path
        d="M17.4012 13.2C18.0642 13.2 18.6012 12.663 18.6012 12C18.6012 11.337 18.0642 10.8 17.4012 10.8C16.7382 10.8 16.2012 11.337 16.2012 12C16.2012 12.663 16.7382 13.2 17.4012 13.2Z"
        stroke="#525252"
        fill="#525252"
        strokeWidth={1}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Left dot */}
      <Path
        d="M6.59875 13.2C7.26175 13.2 7.79875 12.663 7.79875 12C7.79875 11.337 7.26175 10.8 6.59875 10.8C5.93575 10.8 5.39875 11.337 5.39875 12C5.39875 12.663 5.93575 13.2 6.59875 13.2Z"
        stroke="#525252"
        fill="#525252"
        strokeWidth={1}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
