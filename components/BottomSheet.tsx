import GHBottomSheet, {
  BottomSheetBackdrop,
  BottomSheetBackdropProps,
  BottomSheetProps,
  BottomSheetView,
} from "@gorhom/bottom-sheet";
import { BottomSheetMethods } from "@gorhom/bottom-sheet/lib/typescript/types";
import classNames from "classnames";
import { ReactElement, useRef } from "react";
import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const renderBackdrop = (props: BottomSheetBackdropProps) => (
  <BottomSheetBackdrop
    {...props}
    disappearsOnIndex={-1}
    appearsOnIndex={0}
    opacity={0.5}
  />
);

const BottomSheet = ({
  children,
  isOpen,
  isBackdropVisible = false,
  fluid = false,
  ...restProps
}: {
  children: ReactElement[] | ReactElement;
  isOpen?: boolean;
  isBackdropVisible?: boolean;
  fluid?: boolean;
} & BottomSheetProps) => {
  const safeAreaInsets = useSafeAreaInsets();
  const bottomSheetRef = useRef<BottomSheetMethods>();

  return (
    <GHBottomSheet
      ref={bottomSheetRef as any}
      // IOS has rabbit ears
      topInset={safeAreaInsets.top}
      backdropComponent={isBackdropVisible ? renderBackdrop : undefined}
      // Android has bottom bar
      bottomInset={Platform.OS === "android" ? safeAreaInsets.bottom : 0}
      index={0}
      // Disable drag on content to resize because it will conflict with PagerView
      enableContentPanningGesture={false}
      enableDynamicSizing={false}
      handleIndicatorStyle={{
        backgroundColor: "white",
      }}
      style={{ flex: 1 }}
      // handleStyle={{
      //   height: 28,
      //   padding: 0,
      //   justifyContent: "center",
      // }}
      {...restProps}
    >
      <BottomSheetView
        className={classNames("flex-1 bg-white", fluid && "w-full h-full")}
      >
        {children}
      </BottomSheetView>
    </GHBottomSheet>
  );
};

export default BottomSheet;
