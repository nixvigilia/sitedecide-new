export function WorkingOnAnswerCard() {
  return (
    <div className="rounded-xl border border-sky/25 bg-sky/8 px-3 py-2 text-sm text-primary">
      <p className="font-semibold">Working on your answer</p>
      <p className="mt-0.5 text-xs text-slate">Checking the site. This can take a moment.</p>
    </div>
  );
}

export function WorkingOnAnswer() {
  return (
    <div className="flex gap-3">
      <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary-fixed text-on-secondary-container">
        <span className="material-symbols-outlined animate-pulse text-[16px]">insights</span>
      </div>
      <WorkingOnAnswerCard />
    </div>
  );
}
