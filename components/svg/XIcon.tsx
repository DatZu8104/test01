import React from "react";
import Svg, { Path } from "react-native-svg";

interface XIconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

const XIcon: React.FC<XIconProps> = ({
  size = 18,
  color = "#FEFEFF",
  strokeWidth = 3,
}) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20" fill="none">
      <Path
        d="M14.4008 4.80005L4.80078 14.4M4.80078 4.80005L14.4008 14.4"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

export default XIcon;
