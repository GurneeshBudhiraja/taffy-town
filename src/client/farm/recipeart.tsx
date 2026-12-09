// The picture of an invented candy (a Lab entry, or today's Candy of the Day), drawn from its recipe.
import { useEffect, useState } from 'react';
import type { Recipe } from '../../shared/farm/lab';
import { recipeIcon, recipeIconNow } from './field3d/labstage';

/** An invented candy's picture: drawn from its recipe the first time it is needed. */
export const RecipeArt = ({ recipe, size = 56, className }: { recipe: Recipe; size?: number; className?: string }) => {
  const [url, setUrl] = useState<string | undefined>(() => recipeIconNow(recipe));
  useEffect(() => {
    let live = true;
    void recipeIcon(recipe).then((u) => {
      if (live) setUrl(u);
    });
    return () => {
      live = false;
    };
  }, [recipe]);
  return url ? <img src={url} width={size} height={size} className={`cf-icon lb-art ${className ?? ''}`} alt="" draggable={false} /> : <span className="lb-art-wait" style={{ width: size, height: size }} aria-hidden="true" />;
};

