import { useAuth } from "../../lib/auth";
import { FijosYTarjetas } from "../../components/FijosYTarjetas";

export default function Fijos() {
  return <FijosYTarjetas userId={useAuth().session!.user.id} tab="fijos" />;
}
