import classNames from "classnames";
import React from "react";
import { Box } from "./ui/box";

const Container = ({
  children,
  className,
  as,
  ...rest
}: {
  children: any;
  className?: string;
  as?: any;
} & {
  [key: string]: any;
}) => {
  if (as) {
    return React.createElement(as, {
      children,
      className: classNames({
        "px-6": true,
        [className || ""]: !!className,
      }),
      ...rest,
    });
  }

  return (
    <Box
      className={classNames({
        "px-6": true,
        [className || ""]: !!className,
      })}
    >
      {children}
    </Box>
  );
};

export default Container;
