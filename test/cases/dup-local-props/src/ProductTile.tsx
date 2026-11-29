interface Props {
  title: string;
  description: string;
  href: string;
  onClick: () => void;
}
export function ProductTile({ title, description, href, onClick }: Props) {
  return <li><a href={href} onClick={onClick}>{title}</a><small>{description}</small></li>;
}
