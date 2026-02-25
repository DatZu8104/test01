import Svg, { Path, Rect } from "react-native-svg";

export default function ContactSelectorIcon() {
  return (
    <Svg width="20" height="21" viewBox="0 0 20 21" fill="#0DA6F2">
      <Rect
        x="0.416667"
        y="0.916667"
        width="19.1667"
        height="19.1667"
        rx="9.58333"
        fill="white"
      />
      <Rect
        x="0.416667"
        y="0.916667"
        width="19.1667"
        height="19.1667"
        rx="9.58333"
        stroke="white"
        strokeWidth="0.833333"
      />
      <Path
        d="M14.4436 8L8.33247 14.1111L5.55469 11.3333"
        stroke="white"
        strokeWidth="1.11111"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
