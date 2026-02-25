import Svg, { Path } from "react-native-svg";

export default function CameraSVG() {
  return (
    <Svg
      width="64"
      height="53"
      viewBox="0 0 64 53"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <Path
        d="M39.5 2.5H24.5L17 11.5H8C6.4087 11.5 4.88258 12.1321 3.75736 13.2574C2.63214 14.3826 2 15.9087 2 17.5V44.5C2 46.0913 2.63214 47.6174 3.75736 48.7426C4.88258 49.8679 6.4087 50.5 8 50.5H56C57.5913 50.5 59.1174 49.8679 60.2426 48.7426C61.3679 47.6174 62 46.0913 62 44.5V17.5C62 15.9087 61.3679 14.3826 60.2426 13.2574C59.1174 12.1321 57.5913 11.5 56 11.5H47L39.5 2.5Z"
        stroke="#414141"
        strokeWidth={3.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M32 38.5C36.9706 38.5 41 34.4706 41 29.5C41 24.5294 36.9706 20.5 32 20.5C27.0294 20.5 23 24.5294 23 29.5C23 34.4706 27.0294 38.5 32 38.5Z"
        stroke="#414141"
        strokeWidth={3.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
