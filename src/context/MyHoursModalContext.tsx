import React, { createContext, useCallback, useContext, useState } from 'react';

interface MyHoursModalContextValue {
  isOpen: boolean;
  initialVolunteerId: string;
  openModal: (initialId?: string) => void;
  closeModal: () => void;
}

const MyHoursModalContext = createContext<MyHoursModalContextValue | null>(null);

export const MyHoursModalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [initialVolunteerId, setInitialVolunteerId] = useState('');

  const openModal = useCallback((initialId = '') => {
    setInitialVolunteerId(initialId);
    setIsOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setIsOpen(false);
  }, []);

  return (
    <MyHoursModalContext.Provider
      value={{
        isOpen,
        initialVolunteerId,
        openModal,
        closeModal,
      }}
    >
      {children}
    </MyHoursModalContext.Provider>
  );
};

export function useMyHoursModal(): MyHoursModalContextValue {
  const ctx = useContext(MyHoursModalContext);
  if (!ctx) {
    throw new Error('useMyHoursModal must be used inside MyHoursModalProvider.');
  }
  return ctx;
}
