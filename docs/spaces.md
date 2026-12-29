# Karo Spaces

A Space belongs to one user. The hierarchy is Spaces → Space → components → records. Tabs organize components within a Space. They add no nesting. A component has one identity across its tab, Today widget and Genie actions.

## Creation and editing

Start with no Spaces. Personalized onboarding can draft a setup. Users can describe a need to Genie, choose a starter, or add components to a blank Space. All paths lead to an interactive mobile preview. Clearly label sample records and discard them on save. Cancel leaves the original untouched.

When asked to extend a Space, Genie previews an edit to that Space. Show added fields, changed tabs and effects on existing data. Preserve records, component links and pins. Ask which Space only when the target is ambiguous. Review external connections and automation permissions separately. No sharing, marketplace, third-party service templates or bill splitting. One-off calculations stay in chat.

Users control icons, accents, widget layout, fields, formulas, connections and automations. Genie composes approved components and can redesign the layout on request. Keep Karo typography, navigation and controls consistent.

## Starter catalogue

The 17 starters are agreed. These seven implementation groups and tab labels are proposed. Each row shows the primary action and an example Today pin. An optional tab can be omitted when empty or disabled.

| Shared logic | Starter | Tabs | Primary action | Example pin |
|---|---|---|---|---|
| Tasks | Checklist | Items, Completed | Check an item | Next items |
| Tasks | Task Manager | Tasks, Schedule, Completed | Add a task | Due today |
| Scheduling | Planner | Agenda, Week | Block time | Next event |
| Scheduling | Timeline | Timeline, Milestones | Add a dated item | Next milestone |
| Scheduling | Routine | Run, Steps, History | Start sequence | Next step |
| Records | Kanban Board | Board, List | Move a record | In progress |
| Records | Collection | Gallery, List | Save an item | Recent items |
| Records | Database | Records, Fields | Add a record | Filtered count |
| Tracking | Habit Tracker | Today, History, Insights | Mark done | Daily check-in |
| Tracking | Numerical Tracker | Log, Trends | Log a value | Latest value |
| Tracking | Transaction Tracker | Entries, Summary | Record income or expense | Period total |
| Goals | Goal Tracker | Goals, Milestones, Progress | Update progress | Target progress |
| Time | Time Tracker | Sessions, History, Insights | Log time | Time today |
| Time | Countdown | Upcoming, Past | Set a date | Days remaining |
| Time | Timer | Timer, History, Insights | Start focus | Active timer |
| Writing | Journal | Today, Entries | Write an entry | New entry |
| Writing | Notes | Notes, Pinned | Capture a thought | Pinned note |

## Mobile hierarchy

- Today adapts the current activity and upcoming tasks within a stable layout. Users drag and resize small, medium and large widgets. Keep separate weekday and weekend layouts. No automatic widget suggestions or work-hour rearrangement.
- Spaces lists the user's saved Spaces. A Space opens on its primary tab. For a crowded tab bar, the proposed pattern is three visible tabs plus More. A Today pin opens its exact component directly.
- Genie can invoke individual components. Allow manual entry, quick add, voice, chat and authorized imports. Exclude screenshots and file capture for now.
- Keep a central activity history with contextual notifications, pending approvals and undo where supported. Only preapproved workflows run autonomously. Link Spaces through relevant tasks, plans or goals under the user's control.

## First proposed walkthrough

“Help me revise algebra for 25 minutes and track my progress.”

1. Preview one Study Space with Focus, Topics and Progress tabs. Focus uses Timer, Topics uses Checklist and Progress uses Goal Tracker. Show an editable circular timer and a choice to link today's algebra task.
2. Confirm once to save the Space. Pin the timer independently. Small shows remaining time and start or pause. Medium adds task and round. Large adds progress and controls.
3. Start from Today, open Focus and see the same session. Switching tabs inside Karo keeps it running. Hiding the app pauses it. Require explicit resume. Verify mobile background and interrupted-session recovery before release.
4. Default to editable 25-minute rounds, five-minute breaks and a longer break after four rounds. No ambient audio. At the bell, offer extension by 5, 10 or 15 minutes, ask about task completion separately and wait for confirmation before starting a break.
5. Record actual focused time once in Today's plan. A completed round never marks a task done on its own. A temporary timer also logs its session without creating a permanent Space unless requested.
6. Keep Insights optional. Enable streaks, contribution graphs and celebrations only by choice. Respect reduced motion.
7. “Add a weekly study graph” previews an update to Progress. Cancelling retains the current tabs and data. Applying uses existing session history and preserves the Today pin.

No external connection is needed for this walkthrough. A later MCP adapter can expose the same component operations with ownership checks, preview and approval rules.
