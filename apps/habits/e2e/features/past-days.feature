Feature: Logging the day before
  Today opens the day before, and a tap there logs that day without changing today.

  Background:
    Given I have the habit "Vitamins" in "Health"
    And I say "Vitamins" has been tracked since 8 days ago

  Scenario: A tap on the day before logs that day only
    When I go to the day before
    And I tap "Vitamins"
    Then "Vitamins" is done
    And I see "Editing a past day"
    And the "Tap" trace commits on the phone through "Tracking.recordDone"
    When I go to the day after
    Then "Vitamins" is not done
