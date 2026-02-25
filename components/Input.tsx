import classNames from "classnames";
import React, { useState } from "react";
import type { TextInputProps } from "react-native";

import { EyeIcon } from "./ui/icon";
import { Input as GSInput, InputField, InputIcon, InputSlot } from "./ui/input";

export type Props = {
  onIconPressed?: () => null;
  icon?: typeof EyeIcon;
  afterIcon?: typeof EyeIcon;
  placeholder: string;
  size?: string;
  className?: string;
  fieldClassName?: string;
  variant?: "underlined" | "outline" | "rounded";
  fieldProps?: TextInputProps;
  useGSStyle?: boolean;
  value?: string;
  afterIconRenderer?: () => any;
  multilineAutoHeight?: boolean;
  minHeight?: number;
  maxHeight?: number;
};

const Input = (props: Props) => {
  const {
    afterIcon,
    afterIconRenderer,
    icon,
    onIconPressed = () => null,
    placeholder,
    className = "",
    fieldClassName = "",
    fieldProps = {},
    size = "md",
    variant = "outline",
    useGSStyle = false,
    value,
    multilineAutoHeight = false,
    minHeight = 40,
    maxHeight = 80,
    ...rest
  } = props;

  const [autoHeight, setAutoHeight] = useState<number>(minHeight);

  if (multilineAutoHeight) {
    const { onContentSizeChange, ...restFieldProps } = fieldProps;

    return (
      <GSInput
        variant={variant}
        className={classNames({
          "grow bg-0 rounded-xl bg-background-0 border-1 border-background-50":
            !useGSStyle,
          [className]: true,
        })}
        style={{
          minHeight,
          maxHeight,
          height: autoHeight,
        }}
        {...rest}
      >
        {icon && (
          <InputSlot className="pl-3" onPress={onIconPressed}>
            <InputIcon as={icon} size={size as any} />
          </InputSlot>
        )}
        {afterIconRenderer?.()}
        <InputField
          placeholder={placeholder}
          className={fieldClassName}
          {...restFieldProps}
          multiline
          value={value}
          onContentSizeChange={(e) => {
            const newHeight = e.nativeEvent.contentSize.height;
            const clamped = Math.max(minHeight, Math.min(newHeight, maxHeight));
            setAutoHeight(clamped);
            onContentSizeChange?.(e);
          }}
        />
        {afterIcon && (
          <InputSlot className="pr-3" onPress={onIconPressed}>
            <InputIcon as={afterIcon} size={size as any} />
          </InputSlot>
        )}
      </GSInput>
    );
  }

  return (
    <GSInput
      size="lg"
      variant={variant}
      className={classNames({
        "grow bg-0 rounded-xl bg-background-0 border-1 border-background-50":
          !useGSStyle,
        [className]: true,
      })}
      {...rest}
    >
      {icon && (
        <InputSlot className="pl-3" onPress={onIconPressed}>
          <InputIcon as={icon} size={size as any} />
        </InputSlot>
      )}
      {afterIconRenderer?.()}
      <InputField
        placeholder={placeholder}
        className={fieldClassName}
        {...fieldProps}
        value={value}
      />
      {afterIcon && (
        <InputSlot className="pr-3" onPress={onIconPressed}>
          <InputIcon as={afterIcon} size={size as any} />
        </InputSlot>
      )}
    </GSInput>
  );
};

export const UnderlinedInput = ({
  icon,
  onIconPressed = () => null,
  placeholder,
  className = "",
  fieldClassName = "",
  fieldProps = {},
  size = "md",
  ...rest
}: Props) => (
  <GSInput
    size="lg"
    variant="underlined"
    className={classNames({
      "w-full bg-0 rounded-xl flex-nowrap": true,
      [className]: true,
    })}
    {...rest}
  >
    {icon && (
      <InputSlot className="pl-3" onPress={onIconPressed}>
        <InputIcon as={icon} size={size as any} />
      </InputSlot>
    )}
    <InputField
      placeholder={placeholder}
      className={fieldClassName}
      {...fieldProps}
    />
  </GSInput>
);

export default Input;
