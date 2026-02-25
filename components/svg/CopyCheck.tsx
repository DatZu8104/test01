import Svg, { Path } from "react-native-svg";

interface CopyCheckProps {
  size?: number;
  color?: string;
}

export default function CopyCheckSVG({
  size = 20,
  color = "#404040",
}: CopyCheckProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <Path
        d="M9.99984 12.5L11.6665 14.1667L14.9998 10.8333M3.33317 13.3333C2.4165 13.3333 1.6665 12.5833 1.6665 11.6667V3.33334C1.6665 2.41667 2.4165 1.66667 3.33317 1.66667H11.6665C12.5832 1.66667 13.3332 2.41667 13.3332 3.33334M8.33317 6.66667H16.6665C17.587 6.66667 18.3332 7.41286 18.3332 8.33334V16.6667C18.3332 17.5871 17.587 18.3333 16.6665 18.3333H8.33317C7.4127 18.3333 6.6665 17.5871 6.6665 16.6667V8.33334C6.6665 7.41286 7.4127 6.66667 8.33317 6.66667Z"
        stroke={color}
        strokeWidth={1.66}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
