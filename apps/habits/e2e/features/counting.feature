Feature: Counting a habit
  A habit logged by count goes up by one with each tap toward its daily target; holding it opens a menu that can take one back.

  Background:
    Given I have the habit "Vitamins" in "Health"
    And I count "Water" in "Health" with a target of 3 "glasses" a day

  Scenario: Each tap counts one toward the target
    When I tap "Water"
    And I tap "Water"
    Then "Water" shows "2 of 3 glasses"
    And the "Tap" trace commits on the phone through "Tracking.recordDone"
    And the server stores the phone's "v1.EntryRecorded"

  Scenario: The menu takes one back
    When I tap "Water"
    And I tap "Water"
    And I hold "Water"
    And I choose "Take one back"
    Then "Water" shows "1 of 3 glasses"

  Scenario: The count survives a reload
    When I tap "Water"
    And the server stores the phone's "v1.EntryRecorded"
    And I reload Today
    Then "Water" shows "1 of 3 glasses"
