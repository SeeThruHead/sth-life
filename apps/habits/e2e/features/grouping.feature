Feature: Grouping habits
  Habits in a group keep their own schedules and never land on the same day, with rest days between them.
  A habit joins a group from its page, and the Habits page lists the groups.

  Background:
    Given I have the habit "Fitness" in "Health"
    And I add the habit "Gym" in "Health"

  Scenario: A habit starts a group from its page
    When I open "Gym"
    And I start a group from it named "Workouts" with "Fitness"
    And I reload and open "Gym"
    Then I see "Scheduled with Fitness in Workouts: never on the same day, minimum 1 rest day"
    And the "SaveGroup" trace commits on the phone through "Catalogue.saveGroup"
    And the server stores the phone's "v1.GroupSaved"

  Scenario: Leaving a group of two removes it
    When I open "Gym"
    And I start a group from it named "Workouts" with "Fitness"
    And I leave its group
    And I reload and open "Gym"
    Then I see "Keep it off the same day as other habits"
    And the "RemoveGroup" trace commits on the phone through "Catalogue.removeGroup"
