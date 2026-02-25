import { SafeAreaView, StyleProp, ViewProps, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
type Props = React.PropsWithChildren<{
  useInsets?: boolean;
  style?: StyleProp<ViewStyle>;
}> &
  ViewProps;

const SafeAreaViewWrapper = ({
  children,
  useInsets,
  style,
  ...rest
}: Props) => {
  const safeAreaInsets = useSafeAreaInsets();
  return (
    <SafeAreaView
      style={[
        style,
        useInsets && {
          paddingTop: safeAreaInsets.top,
          paddingBottom: safeAreaInsets.bottom,
          paddingLeft: safeAreaInsets.left,
          paddingRight: safeAreaInsets.right,
        },
      ]}
      {...rest}
    >
      {children}
    </SafeAreaView>
  );
};

export default SafeAreaViewWrapper;
