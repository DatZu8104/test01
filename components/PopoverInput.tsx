import { tailwindColors } from "@/constants/Colors";
import { Entypo } from "@expo/vector-icons";
import classNames from "classnames";
import { useRef } from "react";
import { TouchableHighlight, TouchableOpacity } from "react-native";
import Popover, { PopoverPlacement } from "react-native-popover-view";
import { HStack } from "./ui/hstack";
import { Text } from "./ui/text";
import { VStack } from "./ui/vstack";

type Props = {
  label?: string;
  options: {
    label?: string;
    value: any;
    onPress: () => void;
    renderOption?: () => any;
  }[];
  renderLabel?: (sourceRef: any, showPopover: () => void) => any;
  className?: string;
  activeValue?: any;
  disabled?: boolean;
};

const PopoverInput = ({
  options,
  label,
  className,
  renderLabel,
  disabled,
}: Props) => {
  const ref = useRef<any>();
  const onCloseCallbackQueues = useRef<(() => void)[]>([]);

  return (
    <Popover
      ref={ref}
      placement={PopoverPlacement.BOTTOM}
      arrowSize={{ width: 0, height: 0 }}
      popoverStyle={{
        borderRadius: 5,
      }}
      onCloseComplete={() => {
        onCloseCallbackQueues.current.forEach((callback) => callback());
        onCloseCallbackQueues.current = [];
      }}
      from={(sourceRef, showPopover) =>
        renderLabel ? (
          renderLabel(sourceRef, showPopover)
        ) : (
          <TouchableOpacity
            className={classNames("w-full", className)}
            ref={sourceRef as any}
            onPress={showPopover}
            disabled={disabled}
          >
            <HStack className="bg-white border border-gray-300 justify-between px-2 py-2 rounded-lg overflow-hidden">
              <Text>{label}</Text>
              <Entypo name="chevron-small-down" size={24} color="black" />
            </HStack>
          </TouchableOpacity>
        )
      }
    >
      <VStack className="p-[3] bg-white min-w-[200] overflow-hidden shadow-md rounded-sm">
        {options.map(({ label, onPress, renderOption }) => (
          <TouchableHighlight
            onPress={() => {
              ref.current!.requestClose();
              onCloseCallbackQueues.current.push(onPress);
            }}
            underlayColor={tailwindColors.background[50]}
            className="w-full rounded-sm"
          >
            {renderOption ? (
              renderOption()
            ) : (
              <HStack className="gap-4 px-4 py-2 items-center">
                <Text size="md" className="color-typography-700">
                  {label}
                </Text>
              </HStack>
            )}
          </TouchableHighlight>
        ))}
      </VStack>
    </Popover>
  );
};

export default PopoverInput;
