import { Badge } from './AdminUI';
import { SALE_STATUS, saleStatus } from '../../utils/saleStatus';

export default function ProductStatusBadge({ product, category }) {
  const { label, tone } = SALE_STATUS[saleStatus(product, category)];
  return <Badge tone={tone} dot>{label}</Badge>;
}
