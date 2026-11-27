import React, { useState } from 'react';
import { ChevronDown, Phone } from 'lucide-react';
import { CLINIC_INFO, FAQ_ITEMS, type FaqCategory } from '../data/clinicData';

const CATEGORY_TABS: Array<'All' | FaqCategory> = [
  'All',
  'Dental',
  'ENT',
  'Visits & Booking',
];

export const ClinicFaqSection: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<'All' | FaqCategory>('All');
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0]?.id ?? null);

  const visibleItems =
    selectedCategory === 'All'
      ? FAQ_ITEMS
      : FAQ_ITEMS.filter((item) => item.category === selectedCategory);

  const handleCategoryChange = (category: 'All' | FaqCategory) => {
    setSelectedCategory(category);
    const nextList =
      category === 'All' ? FAQ_ITEMS : FAQ_ITEMS.filter((item) => item.category === category);
    if (!nextList.some((item) => item.id === openId)) {
      setOpenId(nextList[0]?.id ?? null);
    }
  };

  const handleToggle = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="py-14 sm:py-20 border-b border-slate-200/80 dark:border-slate-800/80"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left Column: Heading, Filter & Reception Help */}
          <div className="lg:col-span-4 space-y-5">
            <div>
              <p className="text-sm font-semibold text-teal-700 dark:text-teal-400 mb-2">
                Patient Questions
              </p>
              <h2
                id="faq-heading"
                className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance"
              >
                Frequently asked questions
              </h2>
              <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
                Common questions about dental treatments, ENT evaluations, teleconsultations, and
                visiting our Madipakkam clinic.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Filter questions by topic"
              className="flex flex-wrap gap-1.5 pt-1"
            >
              {CATEGORY_TABS.map((category) => {
                const active = selectedCategory === category;
                return (
                  <button
                    key={category}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleCategoryChange(category)}
                    className={`px-3.5 h-9 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-teal-600 bg-teal-600 text-white'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-teal-500'
                    }`}
                  >
                    {category}
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Have a specific symptom or preparation question?
              </p>
              <a
                href={CLINIC_INFO.phoneHref}
                className="inline-flex items-center gap-2 text-sm font-semibold text-teal-700 dark:text-teal-400 hover:underline tabular-nums"
              >
                <Phone className="w-4 h-4" />
                Call {CLINIC_INFO.phoneDisplay}
              </a>
            </div>
          </div>

          {/* Right Column: Accessible Accordion List */}
          <div className="lg:col-span-8 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
            {visibleItems.map((item) => {
              const isOpen = openId === item.id;
              const panelId = `${item.id}-panel`;
              const triggerId = `${item.id}-trigger`;

              return (
                <div key={item.id}>
                  <h3 className="m-0">
                    <button
                      id={triggerId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => handleToggle(item.id)}
                      className="w-full px-5 sm:px-6 py-4 sm:py-5 text-left flex items-start justify-between gap-4 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-500 cursor-pointer"
                    >
                      <div className="space-y-1">
                        <span className="block text-xs font-medium text-teal-700 dark:text-teal-400">
                          {item.category}
                        </span>
                        <span className="block text-sm sm:text-base font-semibold text-slate-900 dark:text-white leading-snug">
                          {item.question}
                        </span>
                      </div>
                      <ChevronDown
                        aria-hidden="true"
                        className={`w-5 h-5 text-slate-500 dark:text-slate-400 shrink-0 mt-1 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-teal-600 dark:text-teal-400' : ''
                        }`}
                      />
                    </button>
                  </h3>

                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={triggerId}
                    hidden={!isOpen}
                    className="px-5 sm:px-6 pb-5 pt-0.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300"
                  >
                    {item.answer}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
