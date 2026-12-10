import { useEffect, useState } from 'react';
import { ArrowRight, RotateCcw, Sparkles, X } from 'lucide-react';
import { useCart } from '../Cart';
import { COMBO_OFFER, QUIZ_STEPS } from '../lib/editorial-catalog';
import { ESSENTIAL_BARS } from '../lib/editorial-data';
import { formatPrice } from '../lib/shopify';

export function SoapQuizModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { add } = useCart();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Array<'kesar' | 'neem' | 'combo'>>([]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.documentElement.classList.add('cart-lock');
    return () => {
      window.removeEventListener('keydown', onKey);
      document.documentElement.classList.remove('cart-lock');
    };
  }, [open, onClose]);

  if (!open) return null;

  const isDone = step >= QUIZ_STEPS.length;
  const currentStep = QUIZ_STEPS[Math.min(step, QUIZ_STEPS.length - 1)];

  const pickOption = (tag: 'kesar' | 'neem' | 'combo') => {
    setAnswers((prev) => [...prev.slice(0, step), tag]);
    setStep((s) => s + 1);
  };

  const resetQuiz = () => {
    setAnswers([]);
    setStep(0);
  };

  const computeMatch = () => {
    const counts = { kesar: 0, neem: 0, combo: 0 };
    for (const a of answers) counts[a] += 1;
    if (counts.combo >= 2 || (counts.kesar > 0 && counts.neem > 0 && counts.combo >= 1)) {
      return COMBO_OFFER;
    }
    if (counts.neem > counts.kesar) return ESSENTIAL_BARS[1]; // Neem Calm
    return ESSENTIAL_BARS[0]; // Kesar Haldi
  };

  const match = computeMatch();

  const handleAddMatch = () => {
    add({
      variantId: match.variantId,
      title: `${match.title} | ${match.pack}`,
      price: match.price,
      compareAt: match.regularPrice,
      image: match.image,
    });
    onClose();
  };

  return (
    <div className="atelier-modal-overlay" onClick={onClose}>
      <div
        className="atelier-quiz-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Find your perfect soap quiz"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="atelier-modal-close"
          onClick={onClose}
          aria-label="Close quiz"
        >
          <X size={20} />
        </button>

        {!isDone ? (
          <div className="quiz-body">
            <p className="quiz-eyebrow">{currentStep.subtitle}</p>
            <h2 className="quiz-question">{currentStep.question}</h2>

            <div className="quiz-progress" aria-hidden="true">
              {QUIZ_STEPS.map((_, idx) => (
                <span key={idx} className={idx <= step ? 'is-active' : ''} />
              ))}
            </div>

            <div className="quiz-options">
              {currentStep.options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className="quiz-option-btn"
                  onClick={() => pickOption(opt.tag)}
                >
                  <div>
                    <span className="quiz-opt-title">{opt.label}</span>
                    <span className="quiz-opt-detail">{opt.detail}</span>
                  </div>
                  <ArrowRight size={16} />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="quiz-result">
            <p className="quiz-eyebrow">
              <Sparkles size={13} /> YOUR PERSONALIZED RITUAL
            </p>
            <div className="quiz-result-grid">
              <div className="quiz-result-arch">
                <img src={match.image} alt={match.alt} />
              </div>
              <div className="quiz-result-copy">
                <h3>{match.title}</h3>
                <p className="quiz-result-sub">{match.subtitle}</p>
                <p className="quiz-result-notes">{match.notes}</p>
                <p className="quiz-result-price">
                  {formatPrice(match.price)}{' '}
                  {match.regularPrice > match.price ? <s>{formatPrice(match.regularPrice)}</s> : null}
                  <span> · {match.pack}</span>
                </p>
                <div className="quiz-result-actions">
                  <button type="button" className="pill-btn dark" onClick={handleAddMatch}>
                    ADD TO BAG <ArrowRight size={15} />
                  </button>
                  <button type="button" className="quiz-retake" onClick={resetQuiz}>
                    <RotateCcw size={14} /> RETAKE
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
