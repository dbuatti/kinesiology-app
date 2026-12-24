
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Star } from "lucide-react";
import { calculateAge, getStarSign } from "@/utils/crm-utils";
import { Client } from "@/types/crm";

interface ClientProfileCardProps {
  client: Client;
}

const ClientProfileCard = ({ client }: ClientProfileCardProps) => {
  return (
    <Card className="overflow-hidden rounded-xl border border-border/60 bg-card shadow-xs">
      <div className="relative h-16 bg-muted/60">
        <div className="absolute -bottom-8 left-5 rounded-full bg-card p-1 shadow-xs ring-1 ring-border/60">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 text-2xl font-semibold text-primary-strong">
            {client.name.charAt(0)}
          </div>
        </div>
      </div>
      <CardContent className="pb-5 pl-5 pr-5 pt-12 space-y-3">
        <div>
          <h2 className="font-serif text-[20px] font-medium leading-tight tracking-[-0.01em] text-foreground">{client.name}</h2>
          {client.pronouns && <p className="mt-0.5 text-[13px] text-muted-foreground">{client.pronouns}</p>}
        </div>
        {client.born && (
          <div className="flex flex-wrap gap-2">
            <Badge className="border-transparent bg-primary/10 text-primary-strong px-2.5 py-0.5 text-[11px] font-medium">
              {calculateAge(client.born)} years old
            </Badge>
            <Badge variant="outline" className="flex gap-1 items-center border-border px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
              <Star size={12} />
              {getStarSign(client.born)}
            </Badge>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default ClientProfileCard;
