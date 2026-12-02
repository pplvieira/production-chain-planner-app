import type { ButtonHTMLAttributes } from "react";

/** moss/pond/kiln = Stocks/Sites/Processes only. brass = other primary. ember = danger. */
export type ButtonTone =
  | "kiln"
  | "moss"
  | "pond"
  | "brass"
  | "ember"
  | "ghost";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  tone?: ButtonTone;
};

export function Button({
  tone = "ghost",
  className = "",
  type = "button",
  ...props
}: Props) {
  return (
    <button type={type} className={`btn btn-${tone} ${className}`} {...props} />
  );
}
