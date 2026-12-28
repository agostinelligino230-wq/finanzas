import { useAuth } from "../../lib/auth";
import { FijosYTarjetas } from "../../components/FijosYTarjetas";

export default function Tarjetas() {
  return <FijosYTarjetas userId={useAuth().session!.user.id} tab="tarjetas" />;
}
