import CustomIcon from "@/components/CustomIcon/CustomIcon";
import { MediaDateRangeFilter } from "@/context/MediaFilterContext";
import { Text, View } from "react-native";
import DatePickerButton from "./DatePickerButton";
import RadioOption from "./RadioOption";

type MediaDateFilterSectionProps = {
  title: string;
  activeOption: MediaDateRangeFilter;
  onOptionChange: (option: MediaDateRangeFilter) => void;
  startDate: Date | null;
  endDate: Date | null;
  onStartDatePress: () => void;
  onEndDatePress: () => void;
  // Translation function and keys
  t: (key: string) => string;
};

const MediaDateFilterSection = ({
  title,
  activeOption,
  onOptionChange,
  startDate,
  endDate,
  onStartDatePress,
  onEndDatePress,
  t,
}: MediaDateFilterSectionProps) => {
  return (
    <View className="mb-4">
      <Text className="font-semibold text-base text-black mb-3">{title}</Text>
      <RadioOption
        label={t("info.filterModal.anyTime")}
        isActive={activeOption === MediaDateRangeFilter.ANY_TIME}
        onPress={() => onOptionChange(MediaDateRangeFilter.ANY_TIME)}
      />
      <RadioOption
        label={t("info.filterModal.thisWeekPast")}
        isActive={activeOption === MediaDateRangeFilter.THIS_WEEK}
        onPress={() => onOptionChange(MediaDateRangeFilter.THIS_WEEK)}
      />
      <RadioOption
        label={t("info.filterModal.thisMonthPast")}
        isActive={activeOption === MediaDateRangeFilter.THIS_MONTH}
        onPress={() => onOptionChange(MediaDateRangeFilter.THIS_MONTH)}
      />
      <View className="w-full border-[#E6E6E6] mt-1 pb-5">
        <Text className="mb-2 text-black font-normal text-base ">
          {t("info.filterModal.custom")}
        </Text>
        <View className="w-full flex-row items-center justify-between">
          <DatePickerButton
            label={t("info.filterModal.start")}
            subtitle={t("info.filterModal.projectStart")}
            date={startDate}
            onPress={onStartDatePress}
          />
          <View className="mx-2">
            <CustomIcon name="arrow-right" size={24} color="black" />
          </View>
          <DatePickerButton
            label={t("info.filterModal.end")}
            subtitle={t("info.filterModal.today")}
            date={endDate}
            onPress={onEndDatePress}
          />
        </View>
      </View>
    </View>
  );
};

export default MediaDateFilterSection;
