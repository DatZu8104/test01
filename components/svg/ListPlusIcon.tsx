import React from "react";
import Svg, { Path } from "react-native-svg";

type ListPlusIconProps = {
  size?: number;
  color?: string;
};

const ListPlusIcon = ({ size = 16, color = "#525252" }: ListPlusIconProps) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
      <Path
        d="M7.33333 8H2M10.6667 4H2M10.6667 12H2M12 6V10M14 8H10"
        stroke={color}
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

export default ListPlusIcon;
