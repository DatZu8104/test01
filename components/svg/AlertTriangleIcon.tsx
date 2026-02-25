import React from "react";
import Svg, { Path } from "react-native-svg";

interface AlertTriangleIconProps {
  size?: number;
  strokeColor?: string;
  strokeWidth?: number;
}

const AlertTriangleIcon: React.FC<AlertTriangleIconProps> = ({
  size = 48,
  strokeColor = "#DCDBDB",
  strokeWidth = 4,
}) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <Path
        d="M24.0008 18V26M24.0008 34H24.0208M43.4608 36L27.4608 7.99996C27.112 7.38437 26.606 6.87234 25.9947 6.5161C25.3833 6.15986 24.6884 5.97217 23.9808 5.97217C23.2733 5.97217 22.5783 6.15986 21.967 6.5161C21.3556 6.87234 20.8497 7.38437 20.5008 7.99996L4.50084 36C4.1482 36.6107 3.96329 37.3038 3.96485 38.009C3.96642 38.7142 4.15439 39.4065 4.50973 40.0156C4.86507 40.6248 5.37513 41.1291 5.98823 41.4776C6.60132 41.8261 7.29565 42.0063 8.00084 42H40.0008C40.7026 41.9992 41.3919 41.8139 41.9994 41.4625C42.6069 41.1112 43.1113 40.6061 43.4619 39.9982C43.8124 39.3902 43.9969 38.7007 43.9967 37.9989C43.9966 37.2971 43.8117 36.6077 43.4608 36Z"
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

export default AlertTriangleIcon;
