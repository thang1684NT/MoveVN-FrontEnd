import { Children, cloneElement, isValidElement, useId, type HTMLAttributes, type ReactElement, type ReactNode } from "react";
import FormDropdown from "@/components/common/FormDropdown";

/** Keeps the existing field markup while giving repeated form rows unique label/control IDs. */
export default function OperationsField({ children, ...props }: HTMLAttributes<HTMLDivElement>) {
  const generatedId = useId();
  let controlId = generatedId;
  function findControl(nodes: ReactNode) {
    Children.forEach(nodes, node => {
      if (!isValidElement<Record<string, unknown>>(node)) return;
      if (["input", "select", "textarea", FormDropdown].includes(node.type as typeof FormDropdown)) {
        if (typeof node.props.id === "string") controlId = node.props.id;
      } else if (node.props.children) findControl(node.props.children as ReactNode);
    });
  }
  findControl(children);
  function connect(nodes: ReactNode): ReactNode {
    return Children.map(nodes, node => {
      if (!isValidElement<Record<string, unknown>>(node)) return node;
      const updates: Record<string, unknown> = {};
      if (node.type === "label" && !node.props.htmlFor) updates.htmlFor = controlId;
      if (["input", "select", "textarea", FormDropdown].includes(node.type as typeof FormDropdown)) updates.id = controlId;
      else if (node.props.children) updates.children = connect(node.props.children as ReactNode);
      return cloneElement(node as ReactElement<Record<string, unknown>>, updates);
    });
  }
  return <div {...props}>{connect(children)}</div>;
}
