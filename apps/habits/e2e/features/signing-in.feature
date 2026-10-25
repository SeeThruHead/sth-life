Feature: Signing in again
  An account logs out and back in and finds its habits as it left them. A wrong password is refused.

  Scenario: Logging back in keeps what was logged
    Given I have the habit "Vitamins" in "Health"
    And I tap "Vitamins"
    And the server stores the phone's "v1.EntryRecorded"
    When I log out
    And I log in with the wrong password
    Then I see "That username and password don't match"
    When I log in
    And I go to "Today"
    Then "Vitamins" is done

  Scenario: A habit needs a category
    Given I sign up
    When I try to add the habit "Vitamins" without a category
    Then I see "Choose a category, or add one first"
