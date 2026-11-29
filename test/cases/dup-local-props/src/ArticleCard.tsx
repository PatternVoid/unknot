interface Props {
  title: string;
  description: string;
  href: string;
  onClick: () => void;
}
export function ArticleCard({ title, description, href, onClick }: Props) {
  return <a href={href} onClick={onClick}><h2>{title}</h2><p>{description}</p></a>;
}
