import { ViewTransition } from "react";
import { Photo } from "@/components/customer/DishParts";
import { sizedImage } from "@/lib/image-size";
import { kitchenTransitionName } from "@/lib/kitchen-preview";

// Shared by the kitchen page and its loading screen, so the photo grows out of the home
// page card and stays put while the menu loads. The small photo is already on the phone
// from that card; it sits underneath until the large one arrives.
export function KitchenHero({ id, name, description, imageUrl, large = false }: { id: string; name: string; description?: string | null; imageUrl: string | null; large?: boolean }) {
  return (
    <ViewTransition name={kitchenTransitionName(id)} share="morph" default="none">
      <header className="relative mt-3 h-[132px] overflow-hidden rounded-[20px] bg-ink sm:h-[180px]">
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={sizedImage(imageUrl, 176)} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : null}
        {imageUrl && large ? <div className="drift absolute inset-0"><Photo src={imageUrl} alt="" width={600} eager /></div> : null}
        <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-ink/90 via-ink/50 to-ink/10 p-4 text-surface sm:p-6">
          <h1 className="text-[22px] font-extrabold leading-7 tracking-[-0.02em] sm:text-[32px] sm:leading-[38px]">{name}</h1>
          {description ? <p className="rise line-clamp-2 max-w-xl text-sm leading-5 text-surface/85">{description}</p> : null}
        </div>
      </header>
    </ViewTransition>
  );
}
