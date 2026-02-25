import classNames from "classnames";
import { X } from "lucide-react-native";
import { TouchableOpacity } from "react-native";
import { Box } from "./ui/box";
import { Text } from "./ui/text";
const Tag = ({
  children,
  color,
  className,
  onRemove,
}: {
  children: React.ReactNode;
  color?: string;
  className?: string;
  onRemove?: () => void;
}) => {
  return (
    <Box
      className={classNames(
        `border rounded-full px-3 py-1 flex flex-row items-center gap-1`,
        className,
      )}
      style={{ borderColor: color }}
    >
      <Text size="md" style={{ color: color }}>
        {children}
      </Text>
      <TouchableOpacity
        accessibilityRole="button"
        onPress={onRemove}
        disabled={!onRemove}
      >
        <X color={color} size={16} />
      </TouchableOpacity>
    </Box>
  );
};

export default Tag;
