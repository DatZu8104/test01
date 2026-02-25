import classNames from "classnames";
import { Card as GSCard } from "./ui/card";

export type Props = {
  children?: any;
  className?: string;
};
const Card = ({ children, className = "", ...restProps }: Props) => (
  <GSCard
    className={classNames({
      "rounded-3xl px-4 py-6 bg-background-white": true,
      [className]: className,
    })}
    {...restProps}
  >
    {children}
  </GSCard>
);

export default Card;
