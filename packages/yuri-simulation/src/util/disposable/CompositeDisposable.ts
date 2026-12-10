type DisposeFunction = () => void;

interface DisposableObject {
  dispose: DisposeFunction;
}

interface LegacyDisposableObject {
  destroy: DisposeFunction;
  dispose?: undefined;
}

type DisposableEntry = DisposeFunction | DisposableObject | LegacyDisposableObject;
type DisposableInput = DisposeFunction | DisposableObject | LegacyDisposableObject;

function isLegacyDisposable(value: DisposableObject | LegacyDisposableObject): value is LegacyDisposableObject {
  return !value.dispose;
}

export class CompositeDisposable {
  private readonly disposables = new Set<DisposableEntry>();

  add(...disposables: DisposableInput[]): void {
    disposables.map((disposable) =>
      this.disposables.add(
        typeof disposable === 'function'
          ? {
              dispose: disposable,
            }
          : disposable,
      ),
    );
  }

  remove(...disposables: DisposableInput[]): void {
    disposables.map((disposable) => this.disposables.delete(disposable));
  }

  dispose(): void {
    this.disposables.forEach((disposable) => {
      if (typeof disposable === 'function') disposable();
      else if (isLegacyDisposable(disposable)) disposable.destroy();
      else disposable.dispose();
    });
    this.disposables.clear();
  }
}
