import { motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, PlayCircle } from 'lucide-react';
import { foodPreviews } from '../data/food';

export function FoodPreviewRail({ onExplore }: { onExplore: (dish: string) => void }) {
  const reduceMotion = useReducedMotion();

  return (
    <section className="preview-section" aria-labelledby="preview-title">
      <div className="preview-head">
        <div>
          <div className="eyebrow eyebrow-light">A LITTLE FOOD INSPIRATION</div>
          <h2 id="preview-title">What's cooking around campus?</h2>
          <p>Little ideas for your next big craving.</p>
        </div>
        <span className="preview-disclaimer">Food inspiration · Not live kitchen footage</span>
      </div>
      <div className="preview-rail">
        {foodPreviews.map((item, index) => (
          <motion.button
            key={item.name}
            type="button"
            className="preview-card"
            style={{ backgroundImage: `linear-gradient(0deg, rgba(18, 15, 13, .84) 0%, rgba(18, 15, 13, .04) 72%), url("${item.image}")` }}
            onClick={() => onExplore(item.name)}
            whileHover={reduceMotion ? undefined : { y: -5, scale: 1.01 }}
            whileTap={reduceMotion ? undefined : { scale: 0.985 }}
            transition={{ duration: 0.22 }}
            aria-label={`Explore ${item.name}`}
          >
            <span className="preview-index">0{index + 1}</span>
            <span className="preview-content">
              <span className="preview-tag"><PlayCircle size={13} /> FOOD INSPIRATION</span>
              <strong>{item.name}</strong>
              <span className="preview-meta">{item.meal}</span>
            </span>
            <span className="preview-arrow"><ArrowUpRight size={17} /></span>
          </motion.button>
        ))}
      </div>
    </section>
  );
}
