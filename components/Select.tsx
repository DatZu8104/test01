import { ChevronDownIcon } from "./ui/icon";
import {
  Select as GSSelect,
  SelectBackdrop,
  SelectContent,
  SelectDragIndicator,
  SelectDragIndicatorWrapper,
  SelectIcon,
  SelectInput,
  SelectItem,
  SelectPortal,
  SelectTrigger,
} from "./ui/select";

export type Props = {
  options: { label: string; value: any }[];
  size?: any;
};

const Select = ({ options, size = "md" }: Props) => (
  <GSSelect className="w-full bg-background-0 rounded-lg pl-2">
    <SelectTrigger
      variant="underlined"
      size={size}
      className="justify-between border-0"
    >
      <SelectInput
        className="color-typography-gray50"
        placeholder="Select option"
      />
      <SelectIcon className="mr-3" as={ChevronDownIcon} />
    </SelectTrigger>
    <SelectPortal>
      <SelectBackdrop />
      <SelectContent>
        <SelectDragIndicatorWrapper>
          <SelectDragIndicator />
        </SelectDragIndicatorWrapper>
        {options.map(({ label, value }) => (
          <SelectItem label={label} value={value} />
        ))}
      </SelectContent>
    </SelectPortal>
  </GSSelect>
);

export default Select;
