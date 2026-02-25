import classNames from "classnames";
import moment from "moment";
import { TouchableOpacity } from "react-native";
import { Text } from "./ui/text";

export type Props = {
  date: string;
  onPress?: () => void;
};

const DatePreview = ({ date: dateString, onPress }: Props) => {
  const date = moment(dateString);
  const today = moment();
  const yesterday = today.clone().subtract(1, "days");
  const tomorrow = today.clone().add(1, "days");

  const isAfterToday = date.isAfter(today, "date");
  const isToday = today.isSame(date, "date");
  const isTomorow = tomorrow.isSame(date, "date");
  const isYesterday = yesterday.isSame(date, "date");
  const isBeforeYesterday = date.isBefore(yesterday, "date");
  const formattedDate = date.format("D MMMM, YYYY");

  const label = () => {
    switch (true) {
      case isTomorow:
        return `Tomorrow (${formattedDate})`;

      case isToday:
        return `Today (${formattedDate})`;

      case isYesterday:
        return `Yesterday (${formattedDate})`;

      default:
        return `${formattedDate}`;
    }
  };

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      className={classNames({
        "my-2 flex justify-start py-1 px-4 rounded-full": true,
        "border-info-200 bg-info-0 border":
          isToday || isTomorow || isAfterToday,
        "bg-warning-0 border border-warning-200": isYesterday,
        "bg-error-0 border border-error-200": isBeforeYesterday,
      })}
    >
      <Text
        className={classNames({
          "color-info-600": isToday || isTomorow || isAfterToday,
          "color-warning-600": isYesterday,
          "color-error-600": isBeforeYesterday,
        })}
      >
        {label()}
      </Text>
    </TouchableOpacity>
  );
};

export default DatePreview;
