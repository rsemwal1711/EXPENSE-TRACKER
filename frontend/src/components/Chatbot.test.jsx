import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import Chatbot from './Chatbot';

describe('Chatbot', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  test('opens the chat window from the bottom-right launcher', () => {
    render(<Chatbot />);

    fireEvent.click(screen.getByRole('button', { name: 'Open chat assistant' }));

    expect(screen.getByRole('region', { name: 'Chat assistant' })).toBeInTheDocument();
  });

  test('shows sign-in guidance when used without an account', async () => {
    render(<Chatbot />);
    fireEvent.click(screen.getByRole('button', { name: 'Open chat assistant' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Chat message' }), {
      target: { value: 'How do I add a transaction?' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));

    await waitFor(() => {
      expect(
        screen.getByText(/please sign in to use the trackmycash assistant/i),
      ).toBeInTheDocument();
    });
  });
});
