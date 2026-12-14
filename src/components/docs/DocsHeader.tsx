
import {
  FileText,
  Star,
  Folder,
  Cloud,
  History,
  MessageSquare,
  Video,
  Lock,
  ChevronDown,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { PROFILE_IMAGE_URL } from '@/config/integrations';

const DocsHeader = () => {
  const menuItems = ["File", "Edit", "View", "Insert", "Format", "Tools", "Extensions", "Help"];

  return (
    <header className="bg-[hsl(var(--docs-surface))] border-b border-border px-4 py-2 flex flex-col gap-1 print:hidden">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-1.5 bg-primary rounded-sm">
            <FileText size={20} className="text-primary-foreground" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-lg font-medium text-foreground/80 px-1 hover:bg-border/50 rounded-sm cursor-pointer transition-colors">
                Clinical Practice Notes
              </span>
              <div className="flex items-center gap-1 text-muted-foreground">
                <Star size={14} className="hover:text-amber-400 cursor-pointer" />
                <Folder size={14} className="hover:text-muted-foreground cursor-pointer" />
                <Cloud size={14} className="text-muted-foreground" />
              </div>
            </div>
            <nav className="flex items-center gap-1">
              {menuItems.map((item) => (
                <button 
                  key={item} 
                  className="text-xs text-muted-foreground px-2 py-0.5 hover:bg-border/50 rounded-sm transition-colors"
                >
                  {item}
                </button>
              ))}
            </nav>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 mr-2">
            <Button variant="ghost" size="icon" className="h-9 w-9 rounded-full text-muted-foreground" aria-label="Version history" title="Version history" >
              <History size={20} />
            </Button>
            <Button variant="ghost" size="icon" className="h-9 w-9 rounded-full text-muted-foreground" aria-label="Comments" title="Comments" >
              <MessageSquare size={20} />
            </Button>
            <Button variant="ghost" aria-label="Video tutorials" title="Video tutorials" className="h-9 gap-1 rounded-full px-3 text-muted-foreground">
              <Video size={20} />
              <ChevronDown size={14} />
            </Button>
          </div>
          
          <Button className="h-10 gap-2 rounded-full px-6 font-semibold">
            <Lock size={18} />
            Share
          </Button>

          <div className="flex items-center gap-3 ml-2">
            <Sparkles size={20} className="text-muted-foreground" />
            <Avatar className="h-8 w-8 border border-border">
              <AvatarImage src={PROFILE_IMAGE_URL} alt="Daniele Buatti" className="object-cover" />
              <AvatarFallback>DB</AvatarFallback>
            </Avatar>
          </div>
        </div>
      </div>
    </header>
  );
};

export default DocsHeader;