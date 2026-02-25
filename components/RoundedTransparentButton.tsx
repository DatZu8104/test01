import classNames from "classnames";
import { TouchableOpacity } from "react-native";

const RoundedTransparentButton = ({
  icon,
  onPress,
  className,
  children,
}: {
  icon: React.ReactNode;
  onPress: () => void;
  className?: string;
  children?: React.ReactNode;
}) => {
  return (
    <TouchableOpacity
      className={classNames(
        "bg-secondary-400 rounded-full p-2 w-[40px] h-[40px] items-center justify-center",
        className,
      )}
      onPress={onPress}
    >
      {icon}
      {children}
    </TouchableOpacity>
  );
};

export default RoundedTransparentButton;
