/** Unmodified official AWS Architecture Icon. Decorative: the name is always printed next to it. */
export function ServiceIcon({ id, size }: { id: string; size: number }) {
  return <img className="service-icon" src={`/aws-icons/${id}.svg`} width={size} height={size} alt="" draggable={false} />;
}
