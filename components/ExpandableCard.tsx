import classNames from "classnames";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import { useState } from "react";
import { TouchableOpacity } from "react-native";
import { Card } from "./ui/card";
import { Text } from "./ui/text";

const ExpandableCard = ({
  children,
  title,
  className,
}: {
  children: React.ReactNode;
  title: React.ReactNode;
  className?: string;
}) => {
  const [isExpanded, setIsExpanded] = useState(true);

  return (
    <Card
      className={classNames(
        `gap-4 pt-4 rounded-2xl border-2 border-gray-200 mt-4 bg-white`,
        className,
      )}
    >
      <TouchableOpacity
        className="mb-2 items-center justify-between flex flex-row"
        onPress={() => setIsExpanded(!isExpanded)}
      >
        <Text className="font-semibold text-typography-900 mb-1" size="xl">
          {title}
        </Text>
        {isExpanded ? (
          <ChevronUp color="black" />
        ) : (
          <ChevronDown color="black" />
        )}
      </TouchableOpacity>
      {isExpanded && children}
    </Card>
  );
};

export default ExpandableCard;
