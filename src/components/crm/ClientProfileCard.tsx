import { Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { calculateAge, getStarSign } from "@/utils/crm-utils";
import { Client } from "@/types/crm";

interface ClientProfileCardProps {
  client: Client;
}

/** Who they are at a glance. The page title already carries the name. */
const ClientProfileCard = ({ client }: ClientProfileCardProps) => {
  if (!client.pronouns && !client.born) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {client.born && (
        <>
          <Badge className="border-transparent bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary-strong">
            {calculateAge(client.born)} years old
          </Badge>
          <Badge variant="outline" className="flex items-center gap-1 border-border px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
            <Star size={12} />
            {getStarSign(client.born)}
          </Badge>
        </>
      )}
      {client.pronouns && <span className="text-[13px] text-muted-foreground">{client.pronouns}</span>}
    </div>
  );
};

export default ClientProfileCard;
