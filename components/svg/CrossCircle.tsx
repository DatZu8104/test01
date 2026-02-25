import Svg, { Path } from "react-native-svg";

export default function CrossCircleSVG({
  color = "#404040",
}: {
  color?: string;
}) {
  return (
    <Svg width="24" height="25" viewBox="0 0 24 25" fill="none">
      <Path
        d="M12 22.5781C17.5228 22.5781 22 18.101 22 12.5781C22 7.05528 17.5228 2.57812 12 2.57812C6.47715 2.57812 2 7.05528 2 12.5781C2 18.101 6.47715 22.5781 12 22.5781Z"
        stroke={color}
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
