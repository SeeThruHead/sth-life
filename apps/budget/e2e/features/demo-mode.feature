Feature: Demo mode
  Demo mode hides every amount on screen in this browser, so Budget can be shown without real numbers.
  The browser remembers it until it is turned off.

  Scenario: Demo mode stays on after a reload until it is turned off
    Given I have a budget
    When I go to "Settings"
    And I turn "Demo mode" on
    And I reload the page
    And I go to "Settings"
    Then "Demo mode" is on
    When I turn "Demo mode" off
    And I reload the page
    And I go to "Settings"
    Then "Demo mode" is off
