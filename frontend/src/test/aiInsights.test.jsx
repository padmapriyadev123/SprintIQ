import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';

vi.mock('../services/api', () => ({
  aiApi: {
    risks: vi.fn().mockResolvedValue({ healthScore: 63, risks: [{ severity: 'HIGH', detail: '3 open task(s) are past their due date.' }], message: 'rule-based' }),
    workload: vi.fn().mockResolvedValue({ members: [{ assignee: 'Alice', openPoints: 12, openTasks: 3 }], flags: [], message: 'ok' }),
    priorities: vi.fn().mockResolvedValue({ recommendations: [], message: '' }),
    sprintDelay: vi.fn(), sprintSummary: vi.fn(),
    ask: vi.fn().mockResolvedValue({ answer: '2 open task(s) are overdue.' }),
  },
}));
import AiInsights from '../components/AiInsights';
import { aiApi } from '../services/api';

describe('AiInsights', () => {
  it('shows an empty state without projects', () => {
    render(<AiInsights projects={[]} />);
    expect(screen.getByText(/Create a project/)).toBeTruthy();
  });

  it('loads and explains risks and workload for the selected project', async () => {
    render(<AiInsights projects={[{ id: 'P1', name: 'Alpha' }]} sprints={[]} />);
    fireEvent.click(screen.getByText('Analyse project'));
    await waitFor(() => expect(screen.getByText(/Project health: 63\/100/)).toBeTruthy());
    expect(aiApi.risks).toHaveBeenCalledWith('P1');
    expect(screen.getByText(/3 open task\(s\) are past their due date/)).toBeTruthy();
    expect(screen.getByText(/Alice: 12 pts/)).toBeTruthy();
  });

  it('sends assistant questions and renders the answer', async () => {
    render(<AiInsights projects={[{ id: 'P1', name: 'Alpha' }]} />);
    fireEvent.change(screen.getByLabelText('Ask about this project'), { target: { value: 'which tasks are overdue?' } });
    fireEvent.click(screen.getByText('Ask'));
    await waitFor(() => expect(screen.getByText('2 open task(s) are overdue.')).toBeTruthy());
    expect(aiApi.ask).toHaveBeenCalledWith('P1', 'which tasks are overdue?');
  });

  it('surfaces service errors instead of fake data', async () => {
    aiApi.risks.mockRejectedValueOnce({ response: { data: { message: 'The AI service is currently unavailable.' } } });
    render(<AiInsights projects={[{ id: 'P1', name: 'Alpha' }]} />);
    fireEvent.click(screen.getByText('Analyse project'));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/unavailable/));
  });
});
